import { startDrag } from "@/ui";
import type { HandleDragOptions, HandleState } from "../keyframe.graph.types";

/**
 * Drags a curve handle. The eases for the pointer's place come from `resolve` and go to
 * `onPreview` once per animation frame and to `onDrop` on release; nothing is written here.
 * Escape cancels.
 */
export function startHandleDrag({ event, resolve, onPreview, onDrop }: HandleDragOptions): void {
  let state: HandleState = new Map();
  startDrag({
    event,
    perFrame: true,
    onMove(dx, dy) {
      state = resolve(dx, dy);
      onPreview(state);
    },
    onEnd(dragged) {
      if (dragged) onDrop(state);
    },
    onCancel: () => onPreview(undefined),
  });
}
