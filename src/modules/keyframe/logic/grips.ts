import type { Grabbed, Grip, GripScene } from "../keyframe.grips.types";

/**
 * What a press at `x, y` of the plane takes: the first of `grips` with a spot in reach, and of its
 * spots there the last, which is drawn over the others.
 */
export function gripAt(
  scene: GripScene,
  grips: readonly Grip[],
  x: number,
  y: number,
): Grabbed | undefined {
  for (const grip of grips) {
    const spot = grip
      .spots(scene)
      .filter(
        (s) => (grip.distance?.(s, x, y, scene) ?? Math.hypot(s.x - x, s.y - y)) <= grip.reach,
      )
      .at(-1);
    if (spot) return { grip, spot };
  }
  return undefined;
}
