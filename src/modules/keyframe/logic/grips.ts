import { keyframeConfig } from "../keyframe.config";
import type { Grabbed, Grip, GripScene } from "../keyframe.grips.types";

/** How far from the middle of its knob a handle, or a corner, takes a press, in px. */
export const KNOB_REACH = keyframeConfig.graph.handleRadius + keyframeConfig.graph.slack.handle;

/**
 * The spot of a grip a press at `x, y` takes, of those in reach: one drawn under it (`covers`), else the
 * nearest, and of two alike the last, which is drawn on top.
 */
function nearest(scene: GripScene, grip: Grip, x: number, y: number) {
  let found: (Pick<Grabbed, "grip" | "spot"> & { away: number; rank: number }) | undefined;
  for (const spot of grip.spots(scene)) {
    const away = grip.distance?.(spot, x, y, scene) ?? Math.hypot(spot.x - x, spot.y - y);
    const rank = grip.covers?.(spot, x, y) ? 0 : away;
    if (away <= grip.reach && rank <= (found?.rank ?? Infinity)) found = { grip, spot, away, rank };
  }
  return found;
}

/**
 * What a press at `x, y` of the plane takes: the first of `grips` with a spot in reach, and of its spots
 * the one `nearest` says. One that yields to another grip (`yieldsTo`) leaves it a press nearer to it.
 */
export function gripAt(
  scene: GripScene,
  grips: readonly Grip[],
  x: number,
  y: number,
): Grabbed | undefined {
  for (const grip of grips) {
    const found = nearest(scene, grip, x, y);
    if (!found) continue;
    const rival = grip.yieldsTo && nearest(scene, grip.yieldsTo, x, y);
    const { grip: taken, spot } = rival && rival.away < found.away ? rival : found;
    return { grip: taken, spot, x, y };
  }
  return undefined;
}
