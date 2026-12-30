import { useEffect, type RefObject } from "react";

/**
 * While `on`, a press elsewhere leaves the input being typed in inside `box` before it does its own work, so
 * what was typed is saved first: on the ruler a press moves the playhead, and on the graph it can take the
 * input away.
 */
export function useLeaveBox(box: RefObject<HTMLElement | null>, on = true): void {
  useEffect(() => {
    if (!on) return;
    const leave = ({ target }: Event) => {
      const input = document.activeElement;
      if (input instanceof HTMLInputElement && input !== target && box.current?.contains(input)) {
        input.blur();
      }
    };
    window.addEventListener("pointerdown", leave, true);
    return () => window.removeEventListener("pointerdown", leave, true);
  }, [box, on]);
}
