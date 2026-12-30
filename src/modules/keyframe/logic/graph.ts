import { MICROS_PER_SECOND } from "@/core";
import type { KeyRef } from "@/modules/animation";
import { keyframeConfig } from "../keyframe.config";
import type { KeyBox, PanelOwner } from "../keyframe.types";
import type { CurveSource, ShownCurve } from "../keyframe.graph.types";
import type { GripScene, KeySpot } from "../keyframe.grips.types";
import { refId, rowId } from "./picking";
import { graphNumber } from "./progress";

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
  height,
  selection,
}: GripScene): KeySpot[] {
  const { keyRadius } = keyframeConfig.graph;
  const spots = curves.flatMap((curve) =>
    curve.track.keys.flatMap((_key, index) => {
      const p = keyPoint(curve, index, pxPerSecond, scrollLeft);
      const ref = curveRef(curve, index);
      const inView =
        p.x >= -keyRadius &&
        p.x <= width + keyRadius &&
        p.y >= -keyRadius &&
        p.y <= height + keyRadius;
      return inView ? [{ ...p, id: refId(ref), ref, curve, index }] : [];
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
    fields.flatMap((field) => {
      const { path } = field;
      const id = rowId(owner.id, path);
      const track = owner.animation[path];
      return track && track.blend !== "step"
        ? [{ id, owner, path, field, track, slot: slots.get(id)! }]
        : [];
    }),
  );
  const main = curved.find(({ id }) => id === primary) ?? curved[0];
  return curved
    .filter((curve) => curve === main || pinned.includes(curve.id))
    .map((curve) => ({ ...curve, primary: curve === main }))
    .sort((a, b) => Number(a.primary) - Number(b.primary));
}
