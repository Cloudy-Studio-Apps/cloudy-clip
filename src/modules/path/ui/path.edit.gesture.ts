import { movePart } from "@/modules/project";
import { startDrag } from "@/ui";
import type { PathEditOptions } from "../path.types";
import { hasHandle, paintPath } from "./path.paint";

/**
 * Drags a point or one of its handles: the overlay is redrawn in the DOM as it moves (Alt moves a
 * handle alone, breaking it from the other), and release hands the new points to `onDrop`, which
 * sends one `path.update`. With Ctrl (Cmd) a press on a point pulls out a handle it doesn't have yet,
 * the one after it first. A press that barely moves does nothing. Escape cancels.
 */
export function startPathEdit({
  event,
  frame,
  size,
  points,
  closed,
  index,
  part: pressed,
  paint = (moved) => paintPath(frame, moved, closed, size),
  onDrop,
  onCancel = () => paint(points),
}: PathEditOptions): void {
  const box = frame.getBoundingClientRect();
  if (box.width === 0 || box.height === 0) return;
  const scaleX = size.width / box.width;
  const scaleY = size.height / box.height;
  const point = points[index]!;
  const missing = (["out", "in"] as const).find((side) => !hasHandle(point, side));
  const pulls = pressed === "point" && (event.ctrlKey || event.metaKey);
  const part = (pulls && missing) || pressed;
  let current = points;
  startDrag({
    event,
    onMove(dx, dy, { altKey }) {
      // Back where it began a handle's pair stays as it is too, in line or not.
      const moved = dx !== 0 || dy !== 0;
      current = moved ? movePart(points, index, part, dx * scaleX, dy * scaleY, altKey) : points;
      paint(current);
    },
    onEnd(dragged) {
      if (dragged) onDrop(current);
    },
    onCancel,
  });
}
