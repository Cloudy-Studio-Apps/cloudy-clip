import type { Grabbed, Grip, GripScene } from "../keyframe.grips.types";

/** The spot of a grip nearest to `x, y`, of those in reach: the last, drawn over the others, when two are as near. */
function nearest(scene: GripScene, grip: Grip, x: number, y: number) {
  let found: (Grabbed & { away: number }) | undefined;
  for (const spot of grip.spots(scene)) {
    const away = grip.distance?.(spot, x, y, scene) ?? Math.hypot(spot.x - x, spot.y - y);
    if (away <= grip.reach && away <= (found?.away ?? Infinity)) found = { grip, spot, away };
  }
  return found;
}

/**
 * What a press at `x, y` of the plane takes: the first of `grips` with a spot in reach, and of its
 * spots the nearest. One that yields to another grip (`yieldsTo`) leaves it a press nearer to it.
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
    return { grip: taken, spot };
  }
  return undefined;
}
