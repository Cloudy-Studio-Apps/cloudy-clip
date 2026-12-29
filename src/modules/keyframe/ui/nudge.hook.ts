import { useEffect, useMemo, type RefObject } from "react";
import { useKernel, useModule } from "@/core";
import type { KeyRef } from "@/modules/animation";
import { timelineRef, timeToPx } from "@/modules/timeline";
import { moveKeys } from "../keyframe.edit.commands";
import { keyframeRef } from "../keyframe.ref";
import type { KeyframeViewState } from "../keyframe.types";
import { nudgedBy } from "../logic/moves";
import { findKeys } from "../logic/picking";
import { findDiamonds, slideDiamonds } from "./key.gesture";
import { useCurrentOwnerOf } from "./owner.hook";

/** Keys that go with a nudge held down: pressing one is no other action. */
const HELD = ["ArrowLeft", "ArrowRight", "Alt", "Shift", "Control", "Meta"];

/**
 * Moves the selected keys by frames while an arrow is held, as one step: each call only shows them
 * further (the diamonds slide, the graph reads `view.nudged`), and one `keyframe.move` runs when a
 * key is let go, the window loses the focus, or a press or another key begins something else. Escape
 * puts them back. After either of the last two, what is still held does nothing until it is let go.
 */
export function useNudge(root: RefObject<HTMLElement | null>): (frames: number) => void {
  const { bus } = useKernel();
  const { view } = useModule(keyframeRef);
  const timeline = useModule(timelineRef);
  const ownerOf = useCurrentOwnerOf();

  const nudge = useMemo(() => {
    const now: { held: KeyframeViewState["nudged"]; spent: boolean } = { held: null, spent: false };
    const show = (next: KeyframeViewState["nudged"], keys: readonly KeyRef[]) => {
      now.held = next;
      const px = timeToPx(next?.delta ?? 0, timeline.view.getState().pxPerSecond);
      if (root.current) slideDiamonds(findDiamonds(root.current, keys), px);
      view.setState({ nudged: next });
    };
    const cancel = () => {
      const was = now.held;
      if (was) show(null, was.keys);
      return was;
    };
    const save = () => {
      const was = cancel();
      if (!was || was.delta === 0) return;
      // Without those an agent removed meanwhile.
      const keys = findKeys(ownerOf, was.keys).map(({ ref }) => ref);
      if (keys.length > 0) void bus.run(moveKeys, { keys, delta: was.delta });
    };
    const interrupt = (end: () => void) => {
      if (!now.held) return;
      end();
      now.spent = true;
    };
    return {
      step(frames: number) {
        if (now.spent) return;
        const keys = now.held?.keys ?? view.getState().selection;
        const delta = nudgedBy(findKeys(ownerOf, keys), now.held?.delta ?? 0, frames);
        show({ keys, delta }, keys);
      },
      listen() {
        const onKeyDown = (event: KeyboardEvent) => {
          if (event.key === "Escape" && (now.held || (now.spent && event.repeat))) {
            event.preventDefault();
            event.stopImmediatePropagation();
            interrupt(cancel);
          } else if (!HELD.includes(event.key)) interrupt(save);
        };
        const letGo = () => {
          now.spent = false;
          save();
        };
        // Any key but Shift, which only changes the step: Alt with Shift held may come as another one.
        const onKeyUp = (event: KeyboardEvent) => {
          if (event.key !== "Shift") letGo();
        };
        const onPress = () => interrupt(save);
        window.addEventListener("keydown", onKeyDown, true);
        window.addEventListener("keyup", onKeyUp, true);
        window.addEventListener("pointerdown", onPress, true);
        window.addEventListener("blur", letGo);
        return () => {
          window.removeEventListener("keydown", onKeyDown, true);
          window.removeEventListener("keyup", onKeyUp, true);
          window.removeEventListener("pointerdown", onPress, true);
          window.removeEventListener("blur", letGo);
          save();
        };
      },
    };
  }, [bus, view, timeline, ownerOf, root]);

  // Before the panel's shortcuts, which only hear a key after this has saved.
  useEffect(() => nudge.listen(), [nudge]);
  return nudge.step;
}
