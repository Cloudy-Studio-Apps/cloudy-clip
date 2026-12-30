import { kitConfig } from "../kit/kit.config";
import type { DragOptions } from "./drag.types";

/** How far the pointer goes before a press is a drag, in px. */
export const DRAG_PX = kitConfig.drag.threshold;

/**
 * Keeps the click that ends a drag from what is under it, which would take it as a press of its own: a
 * button would run, a label focus its box.
 */
export function dropClick(): void {
  const done = new AbortController();
  const options = { capture: true, signal: done.signal };
  const drop = (event: Event) => {
    event.stopPropagation();
    event.preventDefault();
    done.abort();
  };
  window.addEventListener("click", drop, options);
  // Let go outside the window there is no click: the next press, of the pointer or a key, has its
  // own. A key still held down (the Escape that dropped the drag) repeats, and isn't a new press.
  window.addEventListener("pointerdown", () => done.abort(), options);
  window.addEventListener("keydown", (event) => event.repeat || done.abort(), options);
}

/**
 * Follows a press on `window` until release or cancel; Escape (and `cancelsOn`) cancels and goes no further. Until the
 * button is let go, also after Escape, the press selects no text and starts no drag of the webview's
 * own, which would keep the release to itself. Returns what cancels it (nothing once it is over): for one
 * whose element goes away meanwhile.
 */
export function startDrag({
  event,
  threshold = DRAG_PX,
  perFrame,
  onMove,
  onEnd,
  cancelsOn,
  onCancel,
}: DragOptions): () => void {
  const startX = event.clientX;
  const startY = event.clientY;
  let dragged = false;
  let over = false;
  let frame = 0;
  let pending: PointerEvent | undefined;
  const held = new AbortController();

  const flush = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    const e = pending;
    pending = undefined;
    if (e) onMove(e.clientX - startX, e.clientY - startY, e);
  };
  const stop = () => {
    over = true;
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", cancel);
    window.removeEventListener("keydown", key, true);
    cancelAnimationFrame(frame);
  };
  function move(e: PointerEvent) {
    if (!dragged && Math.hypot(e.clientX - startX, e.clientY - startY) < threshold) return;
    dragged = true;
    pending = e;
    if (!perFrame) flush();
    else if (!frame) frame = requestAnimationFrame(flush);
  }
  function up(e: PointerEvent) {
    flush();
    stop();
    onEnd(dragged, e);
  }
  function cancel() {
    if (over) return;
    stop();
    onCancel?.();
  }
  function key(e: KeyboardEvent) {
    if (e.key !== "Escape" && !cancelsOn?.(e)) return;
    e.stopPropagation();
    cancel();
  }
  for (const type of ["selectstart", "dragstart"]) {
    window.addEventListener(type, (e) => e.preventDefault(), { signal: held.signal });
  }
  for (const type of ["pointerup", "pointercancel"]) {
    window.addEventListener(type, () => held.abort(), { signal: held.signal });
  }
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", cancel);
  window.addEventListener("keydown", key, true);
  return cancel;
}
