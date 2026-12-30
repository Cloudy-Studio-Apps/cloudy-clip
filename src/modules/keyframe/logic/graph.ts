import { MICROS_PER_SECOND } from "@/core";
import type { KeyOwner } from "@/modules/animation";
import type { KeyTrack } from "@/modules/project";
import { keyframeConfig } from "../keyframe.config";
import type { KeyBox, PanelOwner } from "../keyframe.types";
import type { CurveSource, ShownCurve, ValueScale } from "../keyframe.graph.types";
import type { GripScene, KeySpot } from "../keyframe.grips.types";
import { refId, rowId } from "./picking";
import { graphNumber, graphValue } from "./progress";
import { spanEnd } from "./range";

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
  const take = (n: number | undefined) => {
    if (n === undefined) return;
    low = Math.min(low, n);
    high = Math.max(high, n);
  };
  const end = spanEnd(owner);
  for (let i = 0; i <= keyframeConfig.graph.rangeSamples; i++) {
    take(
      graphValue(
        track,
        owner.toKeyTime(
          owner.start + ((end - owner.start) * i) / keyframeConfig.graph.rangeSamples,
        ),
      ),
    );
  }
  for (const [i, key] of track.keys.entries()) {
    const time = owner.toTimeline(key.t);
    if (time >= owner.start && time <= end) take(graphNumber(track, i));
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

/** Where the key at `i` sits on the plane, in px from its top-left corner. */
export function keyPoint(
  curve: ShownCurve,
  i: number,
  pxPerSecond: number,
  scrollLeft: number,
): { x: number; y: number } {
  const time = curve.owner.toTimeline(curve.track.keys[i]!.t);
  return {
    x: (time / MICROS_PER_SECOND) * pxPerSecond - scrollLeft,
    y: curve.scale.toY(graphNumber(curve.track, i)),
  };
}

/** The keys of the curves in view, each where it sits on the plane. */
export function keySpots({ curves, pxPerSecond, scrollLeft, width }: GripScene): KeySpot[] {
  const { keyRadius } = keyframeConfig.graph;
  return curves.flatMap((curve) =>
    curve.track.keys.flatMap((key, index) => {
      const p = keyPoint(curve, index, pxPerSecond, scrollLeft);
      const ref = { ownerId: curve.owner.id, path: curve.path, keyId: key.id };
      return p.x >= -keyRadius && p.x <= width + keyRadius
        ? [{ ...p, id: refId(ref), ref, curve, index }]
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
 * (or the first number row when there is no primary, else the first with a curve), without touching
 * the view. Values that jump (`step`) have no curve. In the order they are drawn: the primary last,
 * on top.
 */
export function curveSources(
  rows: readonly PanelOwner[],
  shown: readonly string[],
  primary: string | null,
): CurveSource[] {
  const all = rows.flatMap(({ owner, fields }) =>
    fields.map((field) => ({ owner, path: field.path, id: rowId(owner.id, field.path) })),
  );
  const blendOf = ({ owner, path }: (typeof all)[number]) => owner.animation[path]?.blend;
  const curved = all.filter((r) => blendOf(r) !== "step");
  const fallback =
    curved.find((r) => r.id === primary) ??
    curved.find((r) => blendOf(r) === "number") ??
    curved[0];
  const on = shown.length > 0 ? new Set(shown) : new Set(fallback ? [fallback.id] : []);
  const sources = all.flatMap(({ owner, path, id }, slot) => {
    const track = owner.animation[path];
    return track && track.blend !== "step" && on.has(id)
      ? [{ id, owner, path, track, slot, primary: id === primary || (on.size === 1 && on.has(id)) }]
      : [];
  });
  return sources.sort((a, b) => Number(a.primary) - Number(b.primary));
}
