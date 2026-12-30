import { MICROS_PER_SECOND } from "@/core";
import type { KeyOwner, KeyRef } from "@/modules/animation";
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

/** The key at `i` of a curve, as a reference. */
export const curveRef = ({ owner, path, track }: CurveSource, i: number): KeyRef => ({
  ownerId: owner.id,
  path,
  keyId: track.keys[i]!.id,
});

/**
 * The keys of the curves in view, each where it sits on the plane, in the order they are drawn: the
 * selected ones last, on top, and of the others the primary curve's.
 */
export function keySpots({
  curves,
  pxPerSecond,
  scrollLeft,
  width,
  selection,
}: GripScene): KeySpot[] {
  const { keyRadius } = keyframeConfig.graph;
  const spots = curves.flatMap((curve) =>
    curve.track.keys.flatMap((_key, index) => {
      const p = keyPoint(curve, index, pxPerSecond, scrollLeft);
      const ref = curveRef(curve, index);
      return p.x >= -keyRadius && p.x <= width + keyRadius
        ? [{ ...p, id: refId(ref), ref, curve, index }]
        : [];
    }),
  );
  return spots.sort((a, b) => Number(selection.has(a.id)) - Number(selection.has(b.id)));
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

/** The token of a row's color, for its mark and its curve, by its place in the list (`rowSlots`). */
export function curveColor(slot: number): string {
  const { colors } = keyframeConfig.graph;
  return colors[slot % colors.length]!;
}

/** Every listed row by its name (`rowId`), with its place in the list. */
export function rowSlots(rows: readonly PanelOwner[]): ReadonlyMap<string, number> {
  const ids = rows.flatMap(({ owner, fields }) => fields.map(({ path }) => rowId(owner.id, path)));
  return new Map(ids.map((id, slot) => [id, slot]));
}

/**
 * The curves on show: the primary row's, or the first row's with one, and the pinned ones. Values that
 * jump (`step`) have no curve. In the order they are drawn: the primary last, on top.
 */
export function curveSources(
  rows: readonly PanelOwner[],
  pinned: readonly string[],
  primary: string | null,
): CurveSource[] {
  const slots = rowSlots(rows);
  const curved = rows.flatMap(({ owner, fields }) =>
    fields.flatMap(({ path }) => {
      const id = rowId(owner.id, path);
      const track = owner.animation[path];
      return track && track.blend !== "step"
        ? [{ id, owner, path, track, slot: slots.get(id)! }]
        : [];
    }),
  );
  const main = curved.find(({ id }) => id === primary) ?? curved[0];
  return curved
    .filter((curve) => curve === main || pinned.includes(curve.id))
    .map((curve) => ({ ...curve, primary: curve === main }))
    .sort((a, b) => Number(a.primary) - Number(b.primary));
}
