import { useCallback, useEffect, useRef, type FocusEvent } from "react";
import type { PreviewDraw, PreviewTimes } from "./kit.types";

/**
 * A still picture that plays under the pointer or with the keyboard's focus: draws into the canvas of
 * `canvasRef` (a `PreviewTile`) one frame at `times.still`, and a loop while `handlers`, put on the
 * tile's element, say so. Never plays with reduced motion. Frames are painted by
 * `requestAnimationFrame` straight onto the canvas, with no React state. `draw` and `times` must be
 * stable: a new one stops the loop and draws the still frame again.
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

  useEffect(() => {
    paint(times.still, 0);
    return () => cancelAnimationFrame(frame.current);
  }, [paint, times]);

  const handlers = {
    onPointerEnter: start,
    onPointerLeave: stop,
    // A click that focuses must not leave it playing once the pointer is gone.
    onFocus: (e: FocusEvent) => e.target.matches(":focus-visible") && start(),
    onBlur: stop,
  };
  return { canvasRef, handlers };
}
