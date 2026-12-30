import { useEffect, useMemo, type RefObject } from "react";
import { useKernel, useModule } from "@/core";
import type { KeyRef } from "@/modules/animation";
import { timelineRef, timeToPx } from "@/modules/timeline";
import type { PanelActions } from "../keyframe.actions.types";
import { keyframeRef } from "../keyframe.ref";
import type { KeyframeViewState } from "../keyframe.types";
import { timeEdit } from "../logic/edits";
import { heldSteps, nudgedBy, nudgedValues } from "../logic/moves";
import { findKeys, refId } from "../logic/picking";
import { GRAPH_VIEWS } from "../logic/views";
import { findDiamonds, slideDiamonds } from "./key.gesture";
import { saveEdit } from "./grip.drag";
import { useCurrentOwnerOf } from "./owner.hook";

const ARROWS = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];
/** Keys that go with a nudge held down: pressing one is no other action. */
const HELD = [...ARROWS, "Alt", "Shift", "Control", "Meta"];

/**
 * Moves the selected keys while an arrow is held, by frames in time or by steps in value, as one step:
 * each call only shows them further (the diamonds slide, the graph reads `view.nudged`), and the edit is
 * saved when a key is let go, the window loses the focus, a press or another key begins something else,
 * or the other kind of nudge starts. Escape puts them back. An arrow still held after any of these does
 * nothing until it is let go: without Alt its repeats would step the playhead.
 */
export function useNudge(
  root: RefObject<HTMLElement | null>,
): Pick<PanelActions, "nudge" | "nudgeValue"> {
  const { bus } = useKernel();
  const { view } = useModule(keyframeRef);
  const timeline = useModule(timelineRef);
  const ownerOf = useCurrentOwnerOf();

  const nudge = useMemo(() => {
    // `steps` is what a held value nudge has counted; undefined while time is held, or nothing.
    const now: { held: KeyframeViewState["nudged"]; steps?: number; spent: boolean } = {
      held: null,
      spent: false,
    };
    const show = (next: KeyframeViewState["nudged"], keys: readonly KeyRef[]) => {
      now.held = next;
      const px = timeToPx(next?.edit.delta ?? 0, timeline.view.getState().pxPerSecond);
      if (root.current) slideDiamonds(findDiamonds(root.current, keys), px);
      view.setState({ nudged: next });
    };
    const cancel = () => {
      const was = now.held;
      if (was) show(null, was.keys);
      now.steps = undefined;
      return was;
    };
    const save = () => {
      const was = now.held;
      if (!was) return;
      if (now.steps === undefined) {
        cancel();
        void saveEdit(bus, ownerOf, was.edit);
        return;
      }
      // Values stay on show until they are saved, so no old number comes back in between. They are
      // absolute, so showing them over the saved ones changes nothing; a time's `delta` would add up.
      now.held = null;
      now.steps = undefined;
      void saveEdit(bus, ownerOf, was.edit).then(() => {
        if (!now.held) show(null, was.keys);
      });
    };
    const interrupt = (end: () => void) => {
      if (!now.held) return;
      end();
      now.spent = true;
    };
    return {
      nudge(frames: number) {
        if (now.steps !== undefined) save();
        const keys = now.held?.keys ?? view.getState().selection;
        const delta = nudgedBy(findKeys(ownerOf, keys), now.held?.edit.delta ?? 0, frames);
        show({ keys, edit: timeEdit(keys, delta) }, keys);
      },
      nudgeValue(by: number) {
        if (!GRAPH_VIEWS[view.getState().graph].dragsValue) return;
        if (now.steps === undefined) save();
        const keys = now.held?.keys ?? view.getState().selection;
        const found = findKeys(ownerOf, keys);
        const steps = heldSteps(found, (now.steps ?? 0) + by);
        if (steps === undefined) return;
        now.steps = steps;
        const values = nudgedValues(found, steps);
        const changed = found.map(({ ref }) => ref).filter((ref) => values.has(refId(ref)));
        show({ keys, edit: { ...timeEdit(changed, 0), values } }, keys);
      },
      listen() {
        const onKeyDown = (event: KeyboardEvent) => {
          const { key, repeat } = event;
          const isArrow = ARROWS.includes(key);
          const cancels = key === "Escape" && now.held !== null;
          if (cancels || (now.spent && repeat && (isArrow || key === "Escape"))) {
            event.preventDefault();
            event.stopImmediatePropagation();
            interrupt(cancel);
          } else if (isArrow) now.spent = false;
          else if (!HELD.includes(key)) interrupt(save);
        };
        const letGo = () => {
          now.spent = false;
          save();
        };
        const onKeyUp = ({ key }: KeyboardEvent) => {
          if (ARROWS.includes(key)) letGo();
          // Not Shift, which only changes the step. Alt with Shift held may come as another key.
          else if (key !== "Shift") interrupt(save);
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
  return nudge;
}
