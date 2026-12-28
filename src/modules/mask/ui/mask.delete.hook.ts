import { useEffect } from "react";
import { useModule } from "@/core";
import { pathRef } from "@/modules/path";
import { useOwnShortcut } from "@/modules/timeline";

/**
 * Delete or Backspace for what is selected on the canvas, before the timeline's own reaches the
 * clip, and only while the editor shows (`useOwnShortcut`). It listens on `document`, so what takes
 * the key on `window` (the keyframe panel's keys, a volume line's or a path's point) goes first,
 * whichever mounted first, and one press does one thing. While a path's bar is selected it was
 * pressed after the mask (`holdOverBar`), so the key is left to it.
 */
export function useCanvasDelete(on: boolean, remove: () => void): void {
  const isOwn = useOwnShortcut();
  const path = useModule(pathRef);
  useEffect(() => {
    if (!on) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.key !== "Delete" && e.key !== "Backspace") || !isOwn(e)) return;
      if (path.ui.getState().selected) return;
      e.preventDefault();
      e.stopPropagation();
      remove();
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  });
}
