import { useCallback, useEffect, useRef, type FocusEvent } from "react";
import type { PreviewDraw, PreviewTimes } from "./kit.types";

/**
 * A still picture that plays under the pointer or with the keyboard's focus: draws into the canvas of
 * `canvasRef` (a `PreviewTile`) one frame at `times.still`, and a loop while `handlers`, put on the
 * tile's element, say so. Never plays with reduced motion. Frames are painted by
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

  /** Why it plays: it goes on until neither holds. */
  const held = useRef({ pointer: false, focus: false });
  useEffect(() => {
    paint(times.still, 0);
    if (held.current.pointer || held.current.focus) start();
    return () => cancelAnimationFrame(frame.current);
  }, [paint, start, times]);

  const hold = (by: "pointer" | "focus", on: boolean) => {
    const before = held.current.pointer || held.current.focus;
    held.current[by] = on;
    const now = held.current.pointer || held.current.focus;
    if (now && !before) start();
    if (before && !now) stop();
  };
  const handlers = {
    onPointerEnter: () => hold("pointer", true),
    onPointerLeave: () => hold("pointer", false),
    // A click that focuses must not leave it playing once the pointer is gone.
    onFocus: (e: FocusEvent) => hold("focus", e.target.matches(":focus-visible")),
    onBlur: () => hold("focus", false),
  };
  return { canvasRef, handlers };
}
