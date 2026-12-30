import type { Micros } from "@/core";
import { reachAt, type KeyRef } from "@/modules/animation";
import { inRange, moveTrackKeys, withValues, type Keyframe } from "@/modules/project";
import { pxToTime } from "@/modules/timeline";
import type { CurveSource, EaseChange } from "../keyframe.graph.types";
import type { CurveDragKey, GraphEdit, GripMove, GripScene } from "../keyframe.grips.types";
import { curveRef } from "./graph";
import { clampDelta, movedKey, movedTime } from "./moves";
import { refId } from "./picking";
import { graphNumber } from "./progress";
import { settleSmooth } from "./settle";
import { snapMove } from "./snap";

/** The edit that only moves keys in time. */
export const timeEdit = (keys: readonly KeyRef[], delta: Micros): GraphEdit => ({
  keys,
  delta,
  values: new Map(),
  eases: new Map(),
});

/**
 * The changes `fill` writes, one for each key however often it asks for it: `edit` gives a key's to
 * write on.
 */
export function gatherChanges(fill: (edit: (key: KeyRef) => EaseChange) => void): EaseChange[] {
  const changes = new Map<string, EaseChange>();
  fill((key) => {
    const id = refId(key);
    const change = changes.get(id) ?? { key };
    changes.set(id, change);
    return change;
  });
  return [...changes.values()];
}

/** The edit that only gives keys new curves, by `refId`. */
export const easeEdit = (eases: GraphEdit["eases"]): GraphEdit => ({
  keys: [],
  delta: 0,
  values: new Map(),
  eases,
});

/**
 * The sources as the edit leaves them, which is what saving it writes: each moved key at its new time
 * and value, a key it lands on gone (none when only values change), smooth keys kept in line, then the new
 * curves.
 */
export function previewEdit<S extends Pick<CurveSource, "owner" | "path" | "track">>(
  sources: readonly S[],
  { keys, delta, values, eases }: GraphEdit,
): S[] {
  const moving = new Set(keys.map(refId));
  return sources.map((source) => {
    const { owner, path } = source;
    const id = (key: Keyframe) => refId({ ownerId: owner.id, path, keyId: key.id });
    let { track } = source;
    const moved = track.keys.filter((key) => moving.has(id(key)));
    if (moved.length > 0) {
      const next = new Map<string, number>();
      for (const key of moved) {
        const value = values.get(id(key));
        if (value !== undefined) next.set(key.id, value);
      }
      if (delta !== 0) {
        const times = new Map(moved.map((key) => [key.id, movedTime(owner, key.t, delta)]));
        track = moveTrackKeys(track, times, (t) => reachAt(owner, t), next);
      } else if (next.size > 0) track = withValues(track, next);
      track = settleSmooth(owner, source.track, track);
    }
    if (eases.size > 0 && track.keys.some((key) => eases.has(id(key)))) {
      const given = new Set<string>();
      const eased = track.keys.map((key) => {
        const ease = eases.get(id(key));
        if (!ease) return key;
        given.add(key.id);
        return { ...key, ease };
      });
      track = settleSmooth(owner, track, { ...track, keys: eased }, { given });
    }
    return track === source.track ? source : { ...source, track };
  });
}

/** The selected keys that are on shown curves, as a pull needs them. */
function dragKeys({ curves, selection }: GripScene): CurveDragKey[] {
  return curves.flatMap((curve) =>
    curve.track.keys.flatMap((key, i) => {
      const ref = curveRef(curve, i);
      return selection.has(refId(ref))
        ? [
            {
              ref,
              moved: movedKey({ owner: curve.owner, key }),
              curve,
              value: graphNumber(curve.track, i),
            },
          ]
        : [];
    }),
  );
}

/**
 * What a pull of the selected keys gives: all of them as far in time, snapped and inside their
 * owners, and each number in value by its own curve's scale, inside its range; other keys, and all of
 * them in a view where a height isn't a value, move in time only. Shift keeps the axis with the
 * larger movement.
 */
export function pullKeys(scene: GripScene, { dx, dy: down, shift, snap }: GripMove): GraphEdit {
  const keys = dragKeys(scene);
  const dy = scene.curves.some(({ view }) => view.dragsValue) ? down : 0;
  const { pxPerSecond } = scene;
  const sideways = Math.abs(dx) >= Math.abs(dy);
  let delta = 0;
  if (dx !== 0 && !(shift && !sideways)) {
    const moved = keys.map((k) => k.moved);
    const times = moved.map((m) => m.time);
    const wanted = clampDelta(moved, pxToTime(dx, pxPerSecond));
    delta = clampDelta(moved, snapMove(wanted, times, snap.targets, pxPerSecond, snap.fps));
  }
  const values = new Map<string, number>();
  if (dy !== 0 && !(shift && sideways)) {
    for (const { ref, curve, value } of keys) {
      const { scale, track } = curve;
      if (track.blend !== "number") continue;
      const next = inRange(track, scale.toValue(scale.toY(value) + dy));
      if (next !== value) values.set(refId(ref), next);
    }
  }
  return {
    ...timeEdit(
      keys.map(({ ref }) => ref),
      delta,
    ),
    values,
  };
}
