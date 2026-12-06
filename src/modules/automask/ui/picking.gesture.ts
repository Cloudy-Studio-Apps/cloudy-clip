import type { ProjectFormat } from "@/modules/project";
import type { PickResult } from "./picking.types";

/** How far (screen px) a press must travel to be a box rather than a click. */
const BOX_PX = 12;

interface PickGesture {
  event: PointerEvent;
  frame: HTMLElement;
  format: ProjectFormat;
  /** A box drawn on the frame while dragging; the gesture moves and shows it. */
  rubber: HTMLElement;
  onDone(result: PickResult): void;
}

/**
 * One press on the frame: a click (kept with Alt), or past 12 px a box dragged from the press.
 * Feedback moves the rubber band's style directly; the result is in output px.
 */
export function startPick({ event, frame, format, rubber, onDone }: PickGesture) {
  const box = frame.getBoundingClientRect();
  const toOutput = (e: PointerEvent) => ({
    x: ((e.clientX - box.left) / box.width) * format.width,
    y: ((e.clientY - box.top) / box.height) * format.height,
  });
  const [x0, y0] = [event.clientX, event.clientY];
  let dragging = false;
  const move = (e: PointerEvent) => {
    if (!dragging && Math.hypot(e.clientX - x0, e.clientY - y0) < BOX_PX) return;
    dragging = true;
    rubber.style.display = "block";
    rubber.style.left = `${Math.min(x0, e.clientX) - box.left}px`;
    rubber.style.top = `${Math.min(y0, e.clientY) - box.top}px`;
    rubber.style.width = `${Math.abs(e.clientX - x0)}px`;
    rubber.style.height = `${Math.abs(e.clientY - y0)}px`;
  };
  const stop = () => {
    rubber.style.display = "none";
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", stop);
  };
  const up = (e: PointerEvent) => {
    stop();
    const end = toOutput(e);
    if (!dragging) return onDone({ kind: "click", ...end, alt: e.altKey || event.altKey });
    const start = toOutput(event);
    onDone({
      kind: "box",
      x: Math.min(start.x, end.x),
      y: Math.min(start.y, end.y),
      width: Math.abs(end.x - start.x),
      height: Math.abs(end.y - start.y),
    });
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", stop);
}
