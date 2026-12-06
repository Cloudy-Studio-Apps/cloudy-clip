import type { PathPoint, Vec2 } from "@/modules/project";

/** SVG path data of a closed ring of path points. */
export function pathData(points: PathPoint[]): string {
  const n = points.length;
  if (n === 0) return "";
  const curves = points.map((p, i) => {
    const q = points[(i + 1) % n]!;
    return `C${p.x + p.outX} ${p.y + p.outY} ${q.x + q.inX} ${q.y + q.inY} ${q.x} ${q.y}`;
  });
  return `M${points[0]!.x} ${points[0]!.y}${curves.join("")}Z`;
}

/**
 * Path points on `points` (a closed ring) with handles from a closed Catmull-Rom spline turned
 * into Béziers: each handle is a sixth of the way from the previous point to the next.
 */
export function fitHandles(points: Vec2[]): PathPoint[] {
  const n = points.length;
  return points.map((p, i) => {
    const before = points[(i + n - 1) % n]!;
    const after = points[(i + 1) % n]!;
    const dx = (after.x - before.x) / 6;
    const dy = (after.y - before.y) / 6;
    return { x: p.x, y: p.y, inX: -dx, inY: -dy, outX: dx, outY: dy };
  });
}
