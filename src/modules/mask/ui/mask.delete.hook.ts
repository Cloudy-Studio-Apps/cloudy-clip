import { useEffect } from "react";
import { EDITOR_PAGE, isTyping, pagesRef, useModule } from "@/core";

/**
 * Delete or Backspace for what is selected on the canvas, before the timeline's own reaches the
 * clip; not while typing, nor with a page over the editor, which stays mounted under it. It listens
 * on `document`, so what takes the key on `window` (the keyframe panel's keys, a volume line's or a
 * path's point) goes first, whichever mounted first, and one press does one thing.
 */
export function useCanvasDelete(on: boolean, remove: () => void): void {
  const pages = useModule(pagesRef).store;
  useEffect(() => {
    if (!on) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.key !== "Delete" && e.key !== "Backspace") || isTyping(e.target)) return;
      if (pages.getState().active !== EDITOR_PAGE) return;
      e.preventDefault();
      e.stopPropagation();
      remove();
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  });
}
