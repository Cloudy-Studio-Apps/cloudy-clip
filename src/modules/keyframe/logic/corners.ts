// The corners of a curve that waits and then jumps (Hold): where they show, which level a press is
// on, and what pulling one gives.
import { MICROS_PER_SECOND } from "@/core";
import { cornerOf, nearestFrame, withCorner, type KeyEase } from "@/modules/project";
import { keyframeConfig } from "../keyframe.config";
import type { ShownCurve } from "../keyframe.graph.types";
import type { CornerSpot, GraphEdit, GripMove, GripScene, LineSpot } from "../keyframe.grips.types";
import { pullKeys } from "./edits";
import { curveRef, keySpots } from "./graph";
import { handleTime, shareAt } from "./handles";
import { refId } from "./picking";
import { rowSegments } from "./segments";

/** How far right the curve after the key at `index` jumps on the plane, in px. */
const jumpX = (
  { owner, track }: ShownCurve,
  index: number,
  corner: number,
  { pxPerSecond, scrollLeft }: GripScene,
) => (handleTime(owner, track, index, corner) / MICROS_PER_SECOND) * pxPerSecond - scrollLeft;

/**
 * The corners of the parts the strip would change: where the jump leaves the first key's level and where
 * it meets the next one's, for each level the line stands on. None where its knob would touch a key of its
 * curve, which stays the one to grab.
 */
export function cornerSpots(scene: GripScene): CornerSpot[] {
  const { handleRadius, keyRadius, keyOutline } = keyframeConfig.graph;
  const touching = handleRadius + keyRadius + keyOutline;
  return scene.curves.flatMap((curve) => {
    const { owner, path, track, view, scale } = curve;
    const picked = rowSegments({ ownerId: owner.id, path }, track, scene.selection);
    const spots = track.keys.flatMap((key, index): CornerSpot[] => {
      const corner = picked.has(key.id) ? cornerOf(key.ease) : undefined;
      if (corner === undefined) return [];
      const ref = curveRef(curve, index);
      const spotOn = (level: number, height: number): CornerSpot => ({
        id: `${refId(ref)}|corner|${level - index}`,
        x: jumpX(curve, index, corner, scene),
        y: scale.toY(height),
        ref,
        curve,
        index,
        level,
      });
      return [
        ...(corner > 0 ? [spotOn(index, view.heights(curve, index).at(-1)!)] : []),
        ...(corner < 1 ? [spotOn(index + 1, view.heights(curve, index + 1)[0]!)] : []),
      ];
    });
    if (spots.length === 0) return [];
    const keys = keySpots({ ...scene, curves: [curve] });
    return spots.filter(({ x, y }) => !keys.some((k) => Math.hypot(k.x - x, k.y - y) < touching));
  });
}

/**
 * The key whose level is at `x` px on the line after the key at `index`: that one before the jump, the
 * next one after it. Undefined for a curve that doesn't wait.
 */
export function levelAt(
  { curve, index }: Pick<LineSpot, "curve" | "index">,
  scene: GripScene,
  x: number,
): number | undefined {
  const corner = cornerOf(curve.track.keys[index]!.ease);
  if (corner === undefined) return undefined;
  // With one level, a press just past the jump is on it too.
  const isPast = corner === 0 || (corner < 1 && x >= jumpX(curve, index, corner, scene));
  return isPast ? index + 1 : index;
}

/** What a pull of a level gives: its key up or down, where a height is a value, and never in time. */
export const pullLevel = (
  scene: GripScene,
  curve: ShownCurve,
  level: number,
  move: GripMove,
): GraphEdit =>
  pullKeys({ ...scene, selection: new Set([refId(curveRef(curve, level))]) }, { ...move, dx: 0 });

/** How much of a pull one way counts: what is past the dead zone, so it starts from nothing. */
const pastDeadZone = (pulled: number) =>
  Math.sign(pulled) * Math.max(0, Math.abs(pulled) - keyframeConfig.graph.cornerDeadZone);

/**
 * What a pull of a corner gives: sideways when the curve jumps, on whole frames and between its two keys;
 * up and down the level it is on. Each way has a dead zone, and Shift keeps the larger of the two.
 */
export function pullCorner(
  { x, ref, curve, index, level }: CornerSpot,
  scene: GripScene,
  move: GripMove,
): GraphEdit {
  const { owner, track } = curve;
  const { shift } = move;
  const sideways = Math.abs(move.dx) >= Math.abs(move.dy);
  const dx = shift && !sideways ? 0 : pastDeadZone(move.dx);
  const dy = shift && sideways ? 0 : pastDeadZone(move.dy);
  const eases = new Map<string, KeyEase>();
  if (dx !== 0) {
    const { ease } = track.keys[index]!;
    const time = ((x + dx + scene.scrollLeft) / scene.pxPerSecond) * MICROS_PER_SECOND;
    const corner = shareAt(owner, track, index, nearestFrame(time, owner.fps));
    if (ease && corner !== cornerOf(ease)) eases.set(refId(ref), withCorner(ease, corner));
  }
  const { keys, values } = pullLevel(scene, curve, level, { ...move, dy });
  return { keys: values.size > 0 ? keys : [], delta: 0, values, eases };
}
