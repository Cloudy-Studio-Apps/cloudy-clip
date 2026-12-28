import { useEffect } from "react";
import { notify, useKernel, useModule } from "@/core";
import { keyframeRef, removeKeys } from "@/modules/keyframe";
import { useOwnShortcut } from "@/modules/timeline";
import { inMenu } from "@/ui";

/**
 * The keyboard of the volume lines, drawn nowhere: while a point of a line (a clip's, a track's or
 * the master's) is selected, Delete (or Backspace) removes it with `keyframe.remove` before the
 * timeline's own Delete sees it (so the clip stays), and a press anywhere else but in a menu lets go
 * of the selection. While `keyframe`'s panel is open it handles the keys itself, so this steps aside.
 */
export function ClipLineKeys() {
  const { bus } = useKernel();
  const { view } = useModule(keyframeRef);
  const isOwn = useOwnShortcut();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Delete" && e.key !== "Backspace") return;
      const { mode, focused, selection } = view.getState();
      if (mode !== "normal" || !focused || selection.length === 0 || !isOwn(e)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      void bus.run(removeKeys, { keys: selection }).then((result) => {
        if (!result.ok) notify("error", result.error.message);
      });
    };
    const onDown = (e: PointerEvent) => {
      const { mode, focused } = view.getState();
      if (mode !== "normal" || !focused || inMenu(e.target)) return;
      if (e.target instanceof Element && e.target.closest("[data-clipline-point]")) return;
      view.setState({ focused: false, selection: [] });
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onDown, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointerdown", onDown, true);
    };
  }, [bus, view, isOwn]);
  return null;
}
