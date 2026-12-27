/** A preset mask's outline as path points. */
import { maskOutline, type ClipMask, type MaskShape, type PathPoint } from "@/modules/project";

/**
 * A preset shape's outline as path points relative to the mask's center (rotation stays on the
 * mask), or null for linear and mirror. Segments of no length (a sharp rectangle's corner arcs)
 * are kept so every time gives the same count; `dropFlat` removes them from all times at once.
 */
export function outlinePoints(mask: ClipMask, shape: MaskShape): PathPoint[] | null {
  const segments = maskOutline({ ...mask, shape, x: 0, y: 0, rotation: 0 });
  return (
    segments?.map(([p, out], i) => {
      const prev = segments[(i + segments.length - 1) % segments.length]!;
      return {
        x: p.x,
        y: p.y,
        inX: prev[2].x - p.x,
        inY: prev[2].y - p.y,
        outX: out.x - p.x,
        outY: out.y - p.y,
      };
    }) ?? null
  );
}

/** Whether point `i`'s segment to the next point has no length. */
function flat(points: readonly PathPoint[], i: number): boolean {
  const p = points[i]!;
  const q = points[(i + 1) % points.length]!;
  return p.x === q.x && p.y === q.y && !p.outX && !p.outY && !q.inX && !q.inY;
}

/** The shapes (one per time, same count) without the segments that have no length in all of them. */
export function dropFlat(shapes: PathPoint[][]): PathPoint[][] {
  const first = shapes[0]!;
  const gone = first.map((_, i) => shapes.every((points) => flat(points, i)));
  return shapes.map((points) => {
    const kept = points.map((p) => ({ ...p }));
    // The next point inherits the removed one's in-handle, so the curve before it stays.
    kept.forEach((p, i) => {
      if (gone[i]) Object.assign(kept[(i + 1) % kept.length]!, { inX: p.inX, inY: p.inY });
    });
    return kept.filter((_, i) => !gone[i]);
  });
}
