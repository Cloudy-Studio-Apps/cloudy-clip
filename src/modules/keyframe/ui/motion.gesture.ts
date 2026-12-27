import { startDrag } from "@/ui";
import type { MotionDragOptions } from "../keyframe.graph.types";

/**
 * Drags one diamond of the motion path: it follows the pointer straight in the DOM, along only
 * the axes that have a key there, and on release one `onDrop` with the move in output pixels. A
 * press that barely moves does nothing. Escape cancels.
 */
export function startMotionDrag({
  event,
  frame,
  size,
  diamond,
  at,
  axes,
  onDrop,
}: MotionDragOptions): void {
  const box = frame.getBoundingClientRect();
  if (box.width === 0 || box.height === 0) return;
  const scaleX = size.width / box.width;
  const scaleY = size.height / box.height;
  let moveX = 0;
  let moveY = 0;

  const show = (x: number, y: number) => {
    diamond.style.left = `${((at.x + x) / size.width) * 100}%`;
    diamond.style.top = `${((at.y + y) / size.height) * 100}%`;
  };
  startDrag({
    event,
    onMove(dx, dy) {
      moveX = axes.x ? dx * scaleX : 0;
      moveY = axes.y ? dy * scaleY : 0;
      show(moveX, moveY);
    },
    onEnd(dragged) {
      if (!dragged) return;
      const delta = { x: Math.round(moveX), y: Math.round(moveY) };
      if (delta.x === 0 && delta.y === 0) return show(0, 0);
      onDrop(delta);
    },
    onCancel: () => show(0, 0),
  });
}
