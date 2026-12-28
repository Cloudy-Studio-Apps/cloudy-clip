import { nearestPlace, type MotionPath, type Vec2 } from "@/modules/project";

/**
 * The place on a path nearest to a point, going on from the last one (`from`). On a closed path it counts
 * on over the start point, past 1 or under 0, so a drag that goes over it finds its way back.
 */
export function placeAlong(path: MotionPath, at: Vec2, from: number): number {
  const place = nearestPlace(path, at, from);
  // Whole turns off: the same spot, the short way from the last one.
  return path.closed ? place - Math.round(place - from) : place;
}
