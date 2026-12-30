import { createId, deepEqual, type Logger, type PointReader } from "@/core";
import { EASE_PRESETS, keyEase, kindOf, type KeyEase } from "@/modules/project";
import { keyframeConfig } from "./keyframe.config";
import { createSavedCurves } from "./keyframe.curves.store";
import { easePresets } from "./keyframe.points";
import type { CurveList, CurvePreset, ListedCurve, SavedCurve } from "./keyframe.types";
import { freeName } from "./logic/names";

const builtin: readonly ListedCurve[] = EASE_PRESETS.map((preset) => {
  const hint = keyframeConfig.presetHints[preset.id];
  return { ...preset, source: "builtin", ...(hint && { hint }) };
});

/** The curve as it can be stored in a key, or a thrown error. */
function storable(ease: KeyEase): KeyEase {
  const parsed = keyEase.parse(ease);
  if (parsed.kind === "value") throw new Error('A "value" curve belongs to one field');
  return parsed;
}

/** One kernel's curves: built-in, then the addons', then the user's own saved ones. */
export function createCurveList(points: PointReader, log: Logger): CurveList {
  const store = createSavedCurves();
  let from: readonly [readonly CurvePreset[], readonly SavedCurve[]] | undefined;
  let all: readonly ListedCurve[] = [];

  /** Presets already said to be refused: the list is rebuilt at every save. */
  const refused = new WeakSet<CurvePreset>();

  const addon = (preset: CurvePreset): ListedCurve[] => {
    const parsed = keyEase.safeParse(preset.ease);
    const taken = builtin.some(({ id }) => id === preset.id);
    if (!parsed.success || parsed.data.kind === "value" || taken) {
      if (!refused.has(preset)) {
        log.warn(`Curve "${preset.id}" left out: a built-in's id, or a curve no key can take`);
        refused.add(preset);
      }
      return [];
    }
    return [{ ...preset, ease: parsed.data, source: "addon" }];
  };

  const list = () => {
    const added = points.get(easePresets);
    const { curves } = store.getState();
    if (from?.[0] !== added || from[1] !== curves) {
      from = [added, curves];
      const own = curves.map((curve): ListedCurve => ({ ...curve, source: "saved" }));
      all = [...builtin, ...added.flatMap(addon), ...own];
    }
    return all;
  };

  /** The names of every curve but the one with this id. */
  const names = (but?: string) =>
    list()
      .filter(({ id }) => id !== but)
      .map(({ label }) => label);

  /** Every saved curve's id seen, in the order they were saved: what a removed one goes back by. */
  const order = store.getState().curves.map(({ id }) => id);

  const change = (make: (curves: readonly SavedCurve[]) => SavedCurve[]) =>
    store.setState(({ curves }) => ({ curves: make(curves) }));

  return {
    list,
    subscribe(listener) {
      const offs = [points.subscribe(listener), store.subscribe(listener)];
      return () => offs.forEach((off) => off());
    },
    ease: (id) => list().find((curve) => curve.id === id)?.ease,
    nameOf(ease = { kind: "linear" }) {
      const exact = list().find((curve) => deepEqual(curve.ease, ease));
      if (exact || !kindOf(ease).family) return exact;
      return builtin.find((curve) => curve.ease.kind === ease.kind);
    },
    save(label, ease) {
      const curve = {
        id: createId("curve"),
        label: freeName(label, names()),
        ease: storable(ease),
      };
      order.push(curve.id);
      change((curves) => [...curves, curve]);
      return { ...curve, source: "saved" };
    },
    rename(id, label) {
      const free = freeName(label, names(id));
      change((curves) => curves.map((c) => (c.id === id ? { ...c, label: free } : c)));
    },
    remove: (id) => change((curves) => curves.filter((c) => c.id !== id)),
    restore({ id, label, ease }) {
      if (list().some((curve) => curve.id === id)) return;
      const curve = { id, label: freeName(label, names()), ease: storable(ease) };
      change((curves) =>
        [...curves, curve].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)),
      );
    },
  };
}
