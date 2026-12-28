import { deepEqual } from "@/core";
import { warpPoints, type PathPoint } from "@/modules/project";
import { transformConfig } from "@/modules/transform";
import { startDrag } from "@/ui";
import { boxWarp, lineBounds, STILL } from "../logic/box";
import type { BoxDragOptions } from "../path.types";
import { framePoint } from "./path.paint";

/**
 * Moves, resizes or turns a whole path (`boxWarp`; Shift turns by steps): it is redrawn in the DOM as
 * the pointer moves, and release hands the new points to `onDrop`. A press that barely moves does
 * nothing. Escape puts it back.
 */
export function startBoxDrag({
  event,
  frame,
  size,
  points,
  closed,
  grip,
  paint,
  onDrop,
}: BoxDragOptions): void {
  const bounds = lineBounds(points, closed);
  const at = (e: PointerEvent) => framePoint(frame, size, e.clientX, e.clientY);
  const from = at(event);
  let current: PathPoint[] | null = null;
  startDrag({
    event,
    perFrame: true,
    onMove(_dx, _dy, e) {
      const step = e.shiftKey ? transformConfig.rotation.shiftStep : 0;
      const warp = boxWarp(bounds, grip, from, at(e), step);
      // The same points when nothing changes, not ones a rounding away.
      const still = deepEqual({ ...warp, anchor: STILL.anchor }, STILL);
      current = still ? points : warpPoints(points, warp);
      paint(current);
    },
    onEnd() {
      if (current) onDrop(current);
    },
    onCancel: () => paint(points),
  });
}
