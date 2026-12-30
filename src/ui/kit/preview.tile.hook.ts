import { useCallback, useEffect, useRef, type FocusEvent, type PointerEvent } from "react";
import type { PreviewDraw, PreviewTimes } from "./kit.types";

/** Marks the element of the tile the pointer is on, so the one with the focus can give way. */
const POINTED = "data-preview-pointed";

/**
 * A still picture that plays under the pointer or with the keyboard's focus: draws into the canvas of
 * `canvasRef` (a `PreviewTile`) one frame at `times.still`, and a loop while `handlers`, put on the
 * tile's element, say so, one tile at a time: the pointer goes before the focus. Never plays with reduced motion. Frames are painted by
 * `requestAnimationFrame` straight onto the canvas, with no React state. `draw` and `times` must be
 * stable: a new one starts the picture over.
 */
export function usePreviewTile(draw: PreviewDraw, times: PreviewTimes) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frame = useRef(0);
  const paint = useCallback(
    (progress: number, elapsed: number) => {
      const ctx = canvasRef.current?.getContext("2d");
      if (ctx) draw(ctx, progress, elapsed);
    },
    [draw],
  );

  const stop = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    paint(times.still, 0);
  }, [paint, times]);

  const start = useCallback(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    cancelAnimationFrame(frame.current);
    const t0 = performance.now();
    const { loopSeconds, hold } = times;
    const tick = (now: number): void => {
      const elapsed = (now - t0) / 1000;
      const t = (elapsed % loopSeconds) / loopSeconds;
      paint(Math.min(1, Math.max(0, (t - hold) / (1 - 2 * hold))), elapsed);
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }, [paint, times]);

  /** Why it would play, and whether it does. */
  const held = useRef({ pointer: false, focus: false });
  const playing = useRef(false);
  // One tile at a time: the one under the pointer, before the one with the focus.
  const sync = useCallback(() => {
    const { pointer, focus } = held.current;
    const now = pointer || (focus && !document.querySelector(`[${POINTED}]`));
    if (now === playing.current) return;
    playing.current = now;
    if (now) start();
    else stop();
  }, [start, stop]);

  useEffect(() => {
    paint(times.still, 0);
    if (playing.current) start();
    return () => cancelAnimationFrame(frame.current);
  }, [paint, start, times]);

  // After React's own listeners, which mark the tile the pointer is on.
  useEffect(() => {
    document.addEventListener("pointerover", sync);
    document.addEventListener("pointerout", sync);
    return () => {
      document.removeEventListener("pointerover", sync);
      document.removeEventListener("pointerout", sync);
    };
  }, [sync]);

  const point = (tile: Element, on: boolean) => {
    tile.toggleAttribute(POINTED, on);
    held.current.pointer = on;
    sync();
  };
  const focus = (on: boolean) => {
    held.current.focus = on;
    sync();
  };
  const handlers = {
    onPointerEnter: (e: PointerEvent) => point(e.currentTarget, true),
    onPointerLeave: (e: PointerEvent) => point(e.currentTarget, false),
    // A click that focuses must not leave it playing once the pointer is gone.
    onFocus: (e: FocusEvent) => focus(e.target.matches(":focus-visible")),
    onBlur: () => focus(false),
  };
  return { canvasRef, handlers };
}
