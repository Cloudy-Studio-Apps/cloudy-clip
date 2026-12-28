import { useEffect, useRef, useState, type RefObject } from "react";
import { timelineConfig } from "@/modules/timeline";

/**
 * Where a track's lane sits in the timeline's content (px from its top, and its height), found in
 * the DOM from the overlay's root and measured again when the content resizes. Null until found.
 */
export function useLaneBox(
  root: RefObject<HTMLElement | null>,
  trackId: string | undefined,
): { top: number; height: number } | null {
  const [box, setBox] = useState<{ top: number; height: number } | null>(null);
  const last = useRef(box);
  useEffect(() => {
    const content = root.current?.closest<HTMLElement>(timelineConfig.selectors.content);
    if (!content || !trackId) return;
    const measure = () => {
      const lane = content.querySelector<HTMLElement>(`[data-track-id="${trackId}"]`);
      if (!lane) return;
      const top = lane.getBoundingClientRect().top - content.getBoundingClientRect().top;
      const next = { top, height: lane.offsetHeight };
      const prev = last.current;
      if (prev && prev.top === next.top && prev.height === next.height) return;
      last.current = next;
      setBox(next);
    };
    const resized = new ResizeObserver(measure);
    resized.observe(content);
    measure();
    return () => resized.disconnect();
  }, [root, trackId]);
  return box;
}
