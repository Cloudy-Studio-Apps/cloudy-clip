import { useEffect } from "react";
import { useModule } from "@/core";
import { automaskRef } from "../automask.ref";
import { usePickingActions } from "./picking.actions.hook";

const VIEWS = ["overlay", "matte", "cutout", "outline"] as const;

const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

/**
 * The keys of picking: 1 to 4 pick the view, `[` and `]` jump to the previous and next problem
 * frame, Escape leaves picking. Capture phase, so Escape doesn't also deselect the mask.
 */
export function usePickingKeys() {
  const { ui } = useModule(automaskRef);
  const actions = usePickingActions();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (typing(e.target) || e.ctrlKey || e.metaKey) return;
      const view = VIEWS["1234".indexOf(e.key)];
      if (view) ui.setState({ view });
      else if (e.key === "[") actions.problem(-1);
      else if (e.key === "]") actions.problem(1);
      else if (e.key === "Escape") actions.done();
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });
}
