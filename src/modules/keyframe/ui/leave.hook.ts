import { useEffect } from "react";

/**
 * While `on`, a press elsewhere leaves the box being typed in before it does its own work, so what was typed
 * is saved first: on the ruler a press moves the playhead, and on the graph it can take the box away.
 */
export function useLeaveBox(on = true): void {
  useEffect(() => {
    if (!on) return;
    const leave = ({ target }: Event) => {
      const box = document.activeElement;
      if (box instanceof HTMLInputElement && box !== target) box.blur();
    };
    window.addEventListener("pointerdown", leave, true);
    return () => window.removeEventListener("pointerdown", leave, true);
  }, [on]);
}
