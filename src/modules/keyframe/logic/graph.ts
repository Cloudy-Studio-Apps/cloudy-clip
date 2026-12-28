import { MICROS_PER_SECOND } from "@/core";
import { clampToOwner, toleranceAt, type KeyOwner, type KeyRef } from "@/modules/animation";
import { moveTrackKeys, trackValue } from "@/modules/project";
import type { Keyframe, KeyTrack } from "@/modules/project";
import { keyframeConfig } from "../keyframe.config";
import type { KeyBox, PanelOwner } from "../keyframe.types";
import type { CurveDragKey, CurveSource, ShownCurve, ValueScale } from "../keyframe.graph.types";
import { refId } from "./picking";
import { ownerEnd, spanEnd } from "./range";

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

/**
 * The diamonds of the curves as boxes in screen px, for picking. `origin` is the plane's corner on
 * screen. Keys outside the view are left out.
 */
export function keyBoxes(
  curves: readonly ShownCurve[],
  pxPerSecond: number,
  scrollLeft: number,
  width: number,
  origin: { left: number; top: number },
): KeyBox[] {
  return curves.flatMap((curve) =>
    curve.track.keys.flatMap((key) => {
      const p = keyPoint(curve, key, pxPerSecond, scrollLeft);
      if (
        !p ||
        p.x < -keyframeConfig.graph.keyRadius ||
        p.x > width + keyframeConfig.graph.keyRadius
      )
        return [];
      const x = origin.left + p.x;
      const y = origin.top + p.y;
      return [
        {
          ref: { ownerId: curve.owner.id, path: curve.path, keyId: key.id },
          box: {
            left: x - keyframeConfig.graph.keyRadius,
            top: y - keyframeConfig.graph.keyRadius,
            right: x + keyframeConfig.graph.keyRadius,
            bottom: y + keyframeConfig.graph.keyRadius,
          },
        },
      ];
    }),
  );
}

/**
 * The sources as a drag shows them, which is what `keyframe.move` writes on release: each dragged
 * key at its new time and value, a key it lands on gone. `dragged` holds the
 * `ownerId|path|keyId` of the keys that move.
 */
export function dragPreview(
  sources: readonly CurveSource[],
  dragged: ReadonlySet<string>,
  delta: number,
  values: ReadonlyMap<string, number>,
): CurveSource[] {
  return sources.map((source) => {
    const id = (key: Keyframe) =>
      refId({ ownerId: source.owner.id, path: source.path, keyId: key.id });
    if (!source.track.keys.some((key) => dragged.has(id(key)))) return source;
    const { owner } = source;
    const moves = new Map<string, number>();
    const next = new Map<string, number>();
    for (const key of source.track.keys) {
      if (!dragged.has(id(key))) continue;
      moves.set(key.id, owner.toKeyTime(clampToOwner(owner, owner.toTimeline(key.t) + delta)));
      const value = values.get(id(key));
      if (value !== undefined) next.set(key.id, value);
    }
    const track = moveTrackKeys(source.track, moves, (t) => toleranceAt(owner, t), next);
    return { ...source, track };
  });
}

/**
 * The curves on show, with a color slot by row order. With nothing shown, the primary row is
 * (or the first number row when there is no primary), without touching the view.
 */
export function curveSources(
  rows: readonly PanelOwner[],
  shown: readonly string[],
  primary: string | null,
): CurveSource[] {
  const all = rows.flatMap(({ owner, fields }) =>
    fields.map((field) => ({ owner, path: field.path, id: `${owner.id}:${field.path}` })),
  );
  const numbers = all.filter(({ owner, path }) => owner.animation[path]?.blend === "number");
  const fallback = numbers.find((r) => r.id === primary) ?? numbers[0];
  const on = shown.length > 0 ? new Set(shown) : new Set(fallback ? [fallback.id] : []);
  return all.flatMap(({ owner, path, id }, slot) => {
    const track = owner.animation[path];
    return track && track.blend === "number" && on.has(id)
      ? [{ id, owner, path, track, slot, primary: id === primary || (on.size === 1 && on.has(id)) }]
      : [];
  });
}

/** The selected keys that are on shown curves, as a drag needs them: time limits, scale, range. */
export function dragKeys(curves: readonly ShownCurve[], list: readonly KeyRef[]): CurveDragKey[] {
  const wanted = new Set(list.map(refId));
  return curves.flatMap((curve) =>
    curve.track.keys.flatMap((key) =>
      wanted.has(refId({ ownerId: curve.owner.id, path: curve.path, keyId: key.id })) &&
      typeof key.value === "number"
        ? [
            {
              ref: { ownerId: curve.owner.id, path: curve.path, keyId: key.id },
              moved: {
                time: curve.owner.toTimeline(key.t),
                start: curve.owner.start,
                end: ownerEnd(curve.owner),
              },
              scale: curve.scale,
              value: key.value,
              ...(curve.track.min !== undefined && { min: curve.track.min }),
              ...(curve.track.max !== undefined && { max: curve.track.max }),
            },
          ]
        : [],
    ),
  );
}
