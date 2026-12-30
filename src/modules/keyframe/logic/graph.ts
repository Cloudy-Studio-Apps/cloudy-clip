import { MICROS_PER_SECOND } from "@/core";
import type { KeyOwner } from "@/modules/animation";
import { trackValue } from "@/modules/project";
import type { Keyframe, KeyTrack } from "@/modules/project";
import { keyframeConfig } from "../keyframe.config";
import type { KeyBox, PanelOwner } from "../keyframe.types";
import type { CurveSource, ShownCurve, ValueScale } from "../keyframe.graph.types";
import type { GripScene, KeySpot } from "../keyframe.grips.types";
import { refId, rowId } from "./picking";
import { spanEnd } from "./range";

/** The number a key holds, or undefined for a key that isn't one. */
export function numeric(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

/**
 * How a track's values sit in a plane `height` px tall with `padding` above and below. The range
 * is sampled over the owner's span (to its last key when it has no end), so an overshoot fits, and
 * widened when the curve is flat.
 */
export function valueScale(
  track: KeyTrack,
  owner: KeyOwner,
  height: number,
  padding: number,
): ValueScale {
  let low = Infinity;
  let high = -Infinity;
  const take = (value: unknown) => {
    const n = numeric(value);
    if (n === undefined) return;
    low = Math.min(low, n);
    high = Math.max(high, n);
  };
  const end = spanEnd(owner);
  for (let i = 0; i <= keyframeConfig.graph.rangeSamples; i++) {
    take(
      trackValue(
        track,
        owner.toKeyTime(
          owner.start + ((end - owner.start) * i) / keyframeConfig.graph.rangeSamples,
        ),
      ),
    );
  }
  for (const key of track.keys) {
    const time = owner.toTimeline(key.t);
    if (time >= owner.start && time <= end) take(key.value);
  }
  if (!Number.isFinite(low)) {
    low = 0;
    high = 1;
  }
  if (high - low < keyframeConfig.graph.flatRange) {
    low -= 0.5;
    high += 0.5;
  }
  const plane = Math.max(1, height - 2 * padding);
  return {
    low,
    high,
    toY: (value) => height - padding - ((value - low) / (high - low)) * plane,
    toValue: (y) => low + ((height - padding - y) / plane) * (high - low),
  };
}

/** The sources with their scales for a plane of this height. `frozen` keeps the scales a drag began with. */
export function withScales(
  sources: readonly CurveSource[],
  height: number,
  padding: number,
  frozen?: ReadonlyMap<string, ValueScale>,
): ShownCurve[] {
  return sources.map((source) => ({
    ...source,
    scale: frozen?.get(source.id) ?? valueScale(source.track, source.owner, height, padding),
  }));
}

/** Where a key sits on the plane, in px from its top-left corner. Undefined for a key with no number. */
export function keyPoint(
  curve: ShownCurve,
  key: Keyframe,
  pxPerSecond: number,
  scrollLeft: number,
): { x: number; y: number } | undefined {
  const value = numeric(key.value);
  if (value === undefined) return undefined;
  const time = curve.owner.toTimeline(key.t);
  return {
    x: (time / MICROS_PER_SECOND) * pxPerSecond - scrollLeft,
    y: curve.scale.toY(value),
  };
}

/** The keys of the curves in view, each where it sits on the plane. */
export function keySpots({ curves, pxPerSecond, scrollLeft, width }: GripScene): KeySpot[] {
  const { keyRadius } = keyframeConfig.graph;
  return curves.flatMap((curve) =>
    curve.track.keys.flatMap((key) => {
      const p = keyPoint(curve, key, pxPerSecond, scrollLeft);
      const ref = { ownerId: curve.owner.id, path: curve.path, keyId: key.id };
      return p && p.x >= -keyRadius && p.x <= width + keyRadius
        ? [{ ...p, id: refId(ref), ref, curve }]
        : [];
    }),
  );
}

/** The diamonds of the keys in view as boxes in screen px, for the rubber band. `origin` is the plane's corner on screen. */
export function keyBoxes(scene: GripScene, origin: { left: number; top: number }): KeyBox[] {
  const { keyRadius } = keyframeConfig.graph;
  return keySpots(scene).map(({ ref, x, y }) => ({
    ref,
    box: {
      left: origin.left + x - keyRadius,
      top: origin.top + y - keyRadius,
      right: origin.left + x + keyRadius,
      bottom: origin.top + y + keyRadius,
    },
  }));
}

/**
 * The curves on show, with a color slot by row order. With nothing shown, the primary row is
 * (or the first number row when there is no primary), without touching the view. In the order they
 * are drawn: the primary last, on top.
 */
export function curveSources(
  rows: readonly PanelOwner[],
  shown: readonly string[],
  primary: string | null,
): CurveSource[] {
  const all = rows.flatMap(({ owner, fields }) =>
    fields.map((field) => ({ owner, path: field.path, id: rowId(owner.id, field.path) })),
  );
  const numbers = all.filter(({ owner, path }) => owner.animation[path]?.blend === "number");
  const fallback = numbers.find((r) => r.id === primary) ?? numbers[0];
  const on = shown.length > 0 ? new Set(shown) : new Set(fallback ? [fallback.id] : []);
  const sources = all.flatMap(({ owner, path, id }, slot) => {
    const track = owner.animation[path];
    return track && track.blend === "number" && on.has(id)
      ? [{ id, owner, path, track, slot, primary: id === primary || (on.size === 1 && on.has(id)) }]
      : [];
  });
  return sources.sort((a, b) => Number(a.primary) - Number(b.primary));
}
