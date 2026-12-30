import { useEffect, useState, type RefObject } from "react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import { timelineRef, useHeaderWidth, wheelZoom } from "@/modules/timeline";
import { keyframeConfig } from "../keyframe.config";
import type { PanelWindow } from "../keyframe.types";
import { pagesSpan } from "../logic/range";

/**
 * Keeps the panel on the timeline's scroll: sets `--panel-scroll` (px) on the element, which the
 * bands shift by, and forwards the wheel over the panel: sideways or with Shift scrolls the
 * timeline, with Ctrl zooms around the pointer. One with Alt is the graph's (`useCurveZoom`). Over the
 * toolbar (`data-own-wheel`) it scrolls that sideways instead, a plain wheel too. No renders.
 */
export function usePanelScroll(ref: RefObject<HTMLElement | null>): void {
  const timeline = useModule(timelineRef);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const sync = () =>
      element.style.setProperty(keyframeConfig.panel.scrollVar, `${timeline.scrollLeft()}px`);
    sync();
    const offScroll = timeline.onScroll(sync);
    const offZoom = timeline.view.subscribe(sync);
    const onWheel = (e: WheelEvent) => {
      const own = e.target instanceof Element && e.target.closest("[data-own-wheel]");
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const before = timeline.view.getState().pxPerSecond;
        timeline.zoomAt(e.clientX, before * wheelZoom(e.deltaY));
      } else if (e.altKey) {
        return;
      } else if (own) {
        // Sideways, or with Shift, it scrolls itself.
        if (e.deltaX === 0 && !e.shiftKey) own.scrollLeft += e.deltaY;
      } else if (e.deltaX !== 0 || e.shiftKey) {
        e.preventDefault();
        timeline.setScrollLeft(timeline.scrollLeft() + (e.deltaX !== 0 ? e.deltaX : e.deltaY));
      }
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      offScroll();
      offZoom();
      element.removeEventListener("wheel", onWheel);
    };
  }, [ref, timeline]);
}

/**
 * The scale and the time span the panel draws keys for: the page the view is on and one on each
 * side. It renders only when the view crosses a page or the zoom changes (rule 26).
 */
export function usePanelWindow(ref: RefObject<HTMLElement | null>): PanelWindow {
  const timeline = useModule(timelineRef);
  const pxPerSecond = useStore(timeline.view, (s) => s.pxPerSecond);
  const headerWidth = useHeaderWidth();
  const [page, setPage] = useState<{ page: number; width: number }>({
    page: 0,
    width: keyframeConfig.panel.pageWidth,
  });

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => {
      const width = Math.max(keyframeConfig.panel.minPageWidth, element.clientWidth - headerWidth);
      const next = Math.floor(timeline.scrollLeft() / width);
      setPage((p) => (p.page === next && p.width === width ? p : { page: next, width }));
    };
    measure();
    const offScroll = timeline.onScroll(measure);
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      offScroll();
      observer.disconnect();
    };
  }, [ref, timeline, headerWidth, pxPerSecond]);

  const span = pagesSpan(page.page * page.width, page.width, pxPerSecond);
  return { pxPerSecond, ...span };
}
