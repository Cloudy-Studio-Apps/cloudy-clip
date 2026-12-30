import { useEffect, useRef } from "react";

/**
 * Keeps the keyboard's place when the presets open or close or a part becomes keyframes (`made`): what was pressed is
 * gone then, so the focus goes to the element marked `data-motion-next` in the box this gives the ref of.
 */
export function useFocusAfter(choosing: boolean, made: object) {
  const box = useRef<HTMLDivElement>(null);
  const before = useRef({ choosing, made });
  useEffect(() => {
    const last = before.current;
    before.current = { choosing, made };
    if (last.choosing === choosing && last.made === made) return;
    if (document.activeElement === document.body) {
      box.current?.querySelector<HTMLElement>("[data-motion-next]")?.focus();
    }
  }, [choosing, made]);
  return box;
}
