import { useEffect, type MutableRefObject, type RefObject } from "react";
import { useModule } from "@/core";
import { projectRef } from "@/modules/project";
import { timelineRef } from "@/modules/timeline";
import { keyframeRef } from "../keyframe.ref";

/**
 * Runs `paint` on the graph's canvas, sized for the device, in an animation frame after the project, the
 * view, the list of curves, either zoom, the scroll, the size or the theme change, and when `redrawRef`
 * is called. Never per playback frame.
 */
export function useCurveLoop(
  box: RefObject<HTMLElement | null>,
  canvas: RefObject<HTMLCanvasElement | null>,
  redrawRef: MutableRefObject<() => void>,
  paint: (ctx: CanvasRenderingContext2D) => void,
): void {
  const { view, curves } = useModule(keyframeRef);
  const timeline = useModule(timelineRef);
  const project = useModule(projectRef).store;

  useEffect(() => {
    const root = box.current;
    const element = canvas.current;
    if (!root || !element) return;
    let frame = 0;
    const draw = () => {
      frame = 0;
      const width = root.clientWidth;
      const height = root.clientHeight;
      const ctx = element.getContext("2d");
      if (!ctx || width === 0 || height === 0) return;
      const dpr = window.devicePixelRatio || 1;
      const w = Math.round(width * dpr);
      const h = Math.round(height * dpr);
      if (element.width !== w || element.height !== h) {
        element.width = w;
        element.height = h;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paint(ctx);
    };
    const request = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    redrawRef.current = request;
    const observer = new ResizeObserver(request);
    observer.observe(root);
    // The colors come from theme tokens, which change with `data-theme` on <html>.
    const theme = new MutationObserver(request);
    theme.observe(document.documentElement, { attributeFilter: ["data-theme"] });
    // A canvas asks for the labels' font as it draws them, and doesn't draw again once it is there.
    document.fonts.addEventListener("loadingdone", request);
    const offs = [
      timeline.onScroll(request),
      timeline.view.subscribe(request),
      project.api.subscribe(request),
      view.subscribe(request),
      // A curve's new name has another width, so the tag is placed again.
      curves.subscribe(request),
    ];
    request();
    return () => {
      cancelAnimationFrame(frame);
      redrawRef.current = () => undefined;
      observer.disconnect();
      theme.disconnect();
      document.fonts.removeEventListener("loadingdone", request);
      for (const off of offs) off();
    };
  }, [box, canvas, redrawRef, paint, view, curves, timeline, project]);
}
