import { DRAG_PX, startDrag } from "@/ui";
import { draggedLength } from "../logic/edge";
import type { EdgeDragOptions } from "../timeline.types";

/**
 * Drags a length from an edge of a clip. On move, `onPreview` gets the length (direct DOM, no
 * renders); on release, `onDrop` gets it once, and only if it changed. Escape and a cancelled
 * pointer put it back.
 */
export function startEdgeDrag({
  down,
  edge,
  current,
  duration,
  pxPerSecond,
  onPreview,
  onDrop,
}: EdgeDragOptions): void {
  let length = current;
  let moved = false;
  startDrag({
    event: down,
    threshold: 0,
    onMove(dx) {
      // Only sideways travel counts: a length has no up or down.
      if (!moved && Math.abs(dx) < DRAG_PX) return;
      moved = true;
      length = draggedLength(edge, current, dx, pxPerSecond, duration);
      onPreview(length);
    },
    onEnd() {
      if (moved && length !== current) onDrop(length);
      else if (moved) onPreview(current);
    },
    onCancel() {
      if (moved) onPreview(current);
    },
  });
}
