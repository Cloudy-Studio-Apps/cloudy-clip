// The corners of a curve that waits and then jumps (Hold): where they show, which level a press is
// on, and what pulling one gives.
import { cornerOf, nearestFrame, withCorner, type KeyEase } from "@/modules/project";
import { keyframeConfig } from "../keyframe.config";
import type { ShownCurve } from "../keyframe.graph.types";
import type { CornerSpot, GraphEdit, GripMove, GripScene, LineSpot } from "../keyframe.grips.types";
import { pullKeys } from "./edits";
import { curveRef, timeAt } from "./graph";
import { shareAt } from "./handles";
import { partSpots, shareX } from "./knobs";
import { refId } from "./picking";

/**
 * The corners of the parts the strip would change: where the jump leaves the first key's level and where
 * it meets the next one's, for each level the line stands on (`partSpots`).
 */
export function cornerSpots(scene: GripScene): CornerSpot[] {
  return partSpots(scene, (part, ease): CornerSpot[] => {
    const { ref, curve, index } = part;
    const corner = cornerOf(ease);
    if (corner === undefined) return [];
    const { view, scale } = curve;
    const spotOn = (level: number, height: number): CornerSpot => ({
      ...part,
      id: `${refId(ref)}|corner|${level - index}`,
      x: shareX(curve, index, corner, scene),
      y: scale.toY(height),
      level,
    });
    return [
      ...(corner > 0 ? [spotOn(index, view.heights(curve, index).at(-1)!)] : []),
      ...(corner < 1 ? [spotOn(index + 1, view.heights(curve, index + 1)[0]!)] : []),
    ];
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
  const isPast = corner === 0 || (corner < 1 && x >= shareX(curve, index, corner, scene));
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
    const corner = shareAt(owner, track, index, nearestFrame(timeAt(scene, x + dx), owner.fps));
    if (ease && corner !== cornerOf(ease)) eases.set(refId(ref), withCorner(ease, corner));
  }
  const { keys, values } = pullLevel(scene, curve, level, { ...move, dy });
  return { keys: values.size > 0 ? keys : [], delta: 0, values, eases };
}
