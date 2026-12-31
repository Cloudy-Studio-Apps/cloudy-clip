import { turned, type ClipPlacement } from "@/modules/project";
import type { FramePoint } from "../transform.types";

/** Whether a frame point falls inside a (possibly rotated) placed picture. */
export function containsPoint(placement: ClipPlacement, point: FramePoint): boolean {
  // A picture squashed to nothing (Width or Height at 0) can't be clicked.
  if (placement.width === 0 || placement.height === 0) return false;
  // Rotate the point into the picture's own axes.
  const local = turned(point.x - placement.cx, point.y - placement.cy, -placement.rotation);
  return Math.abs(local.x) <= placement.width / 2 && Math.abs(local.y) <= placement.height / 2;
}

/** The first placement (top-most layer first) containing the point, as an index; -1 if none. */
export function topmostAt(placements: readonly ClipPlacement[], point: FramePoint): number {
  return placements.findIndex((placement) => containsPoint(placement, point));
}
