import { useEffect, useRef } from "react";

/**
 * Keeps the keyboard's place when the presets open or close: what was pressed is gone then, so the focus
 * goes to the element marked `data-motion-next` in the box this gives the ref of.
 */
export function useFocusAfter(choosing: boolean) {
  const box = useRef<HTMLDivElement>(null);
  const before = useRef(choosing);
  useEffect(() => {
    if (before.current === choosing) return;
    before.current = choosing;
    if (document.activeElement === document.body) {
      box.current?.querySelector<HTMLElement>("[data-motion-next]")?.focus();
    }
  }, [choosing]);
  return box;
}
