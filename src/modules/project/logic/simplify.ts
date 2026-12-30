import type { Micros } from "@/core";

/**
 * Thins points in time order to draw straight lines between: none of the dropped ones is farther
 * than `tolerance` from the line drawn between the kept ones on its two sides. The first and last
 * points are always kept, and so are both sides of a jump (points sharing a time). One look at each
 * point, however long the stretch.
 */
export function simplify<P extends { at: Micros; value: number }>(
  points: readonly P[],
  tolerance: number,
): P[] {
  const first = points[0];
  if (!first) return [];
  const kept: P[] = [first];
  let from = first;
  let before = first;
  // The slopes of the lines from `from` that pass every point since within the tolerance.
  let low = -Infinity;
  let high = Infinity;
  const keep = (point: P) => {
    if (point !== from) kept.push(point);
    from = point;
    low = -Infinity;
    high = Infinity;
  };
  for (const here of points.slice(1)) {
    if (here.at === before.at) {
      keep(before);
      keep(here);
    } else {
      const slope = (here.value - from.value) / (here.at - from.at);
      if (slope < low || slope > high) keep(before);
      const span = here.at - from.at;
      low = Math.max(low, (here.value - tolerance - from.value) / span);
      high = Math.min(high, (here.value + tolerance - from.value) / span);
    }
    before = here;
  }
  keep(before);
  return kept;
}
