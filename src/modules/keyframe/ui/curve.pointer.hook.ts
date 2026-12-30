import { useEffect, type MutableRefObject, type RefObject } from "react";
import { flushSync } from "react-dom";
import { useKernel, useModule } from "@/core";
import { pxToTime } from "@/modules/timeline";
import { DRAG_PX, type MenuPoint } from "@/ui";
import { keyframeRef } from "../keyframe.ref";
import type { PanelActions } from "../keyframe.actions.types";
import type { GraphState } from "../keyframe.graph.types";
import type { Grabbed, GripScene, ReadoutHandle } from "../keyframe.grips.types";
import { keyBoxes } from "../logic/graph";
import { added, keysInBox, shownSelection } from "../logic/picking";
import { startBoxSelect } from "./box.gesture";
import { saveEdit, startGripDrag } from "./grip.drag";
import { useCurrentOwnerOf } from "./owner.hook";
import { useKeySnap } from "./snap.hook";

const isAdditive = ({ ctrlKey, metaKey, shiftKey }: MouseEvent) => ctrlKey || metaKey || shiftKey;

/**
 * The graph's presses: on one of `GRIPS`, what it selects and then a drag of it, saved as one step on
 * release; on empty plane, a rubber band. Any press lets go of the picked handle, unless it is on one.
 * A double click opens what it is on (`Grip.open`), but not with Ctrl or Shift, nor after a drag.
 * `scene` gives the graph as it is on screen, `gripUnder` what is there at a point, and a drag shows
 * through `state.preview`, with `readout` saying where it is.
 */
export function useCurvePointer(
  canvas: RefObject<HTMLCanvasElement | null>,
  root: RefObject<HTMLElement | null>,
  state: MutableRefObject<GraphState>,
  scene: () => GripScene,
  gripUnder: (at: MenuPoint, scene: GripScene) => Grabbed | undefined,
  redraw: () => void,
  readout: RefObject<ReadoutHandle | null>,
  actions: PanelActions,
): void {
  const { bus } = useKernel();
  const panel = useModule(keyframeRef);
  const ownerOf = useCurrentOwnerOf();
  const snapFor = useKeySnap();

  useEffect(() => {
    const element = canvas.current;
    const area = root.current;
    if (!element || !area) return;
    const { view } = panel;

    /** The last two presses and what each was on: the first one may bring a handle under the second. */
    let presses: readonly (MenuPoint & { hit?: Grabbed })[] = [];
    const onDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      const now = scene();
      const additive = isAdditive(event);
      const hit = gripUnder(event, now);
      presses = [...presses.slice(-1), { hit, clientX: event.clientX, clientY: event.clientY }];
      view.setState({ handle: null });
      if (hit) {
        // Drawn before the drag begins: a press can change which curves show, and the drag is of those.
        if (!flushSync(() => hit.grip.press(hit.spot, panel, additive))) return;
        startGripDrag({
          ...hit,
          event,
          scene: scene(),
          panel,
          state,
          redraw,
          readout,
          snap: snapFor(view.getState().selection),
          save: (edit) => saveEdit(bus, ownerOf, edit),
        });
        return;
      }
      const boxes = keyBoxes(now, element.getBoundingClientRect());
      const { selection } = view.getState();
      startBoxSelect({
        event,
        root: area,
        onDone: (found) => {
          const picked = keysInBox(boxes, found);
          view.setState(shownSelection(additive ? added(selection, picked) : picked));
        },
      });
    };

    /** After both presses, which are over by then and only selected: what the first one was on opens. */
    const onDouble = (event: MouseEvent) => {
      const [first, second] = presses;
      presses = [];
      const moved = [first, second].some(
        (press) =>
          !press ||
          Math.hypot(event.clientX - press.clientX, event.clientY - press.clientY) >= DRAG_PX,
      );
      if (!first?.hit || moved || isAdditive(event)) return;
      const { pxPerSecond, scrollLeft } = scene();
      const x = event.clientX - element.getBoundingClientRect().left;
      const { grip, spot } = first.hit;
      grip.open?.(spot, actions, {
        x: event.clientX,
        y: event.clientY,
        time: pxToTime(scrollLeft + x, pxPerSecond),
      });
    };

    element.addEventListener("pointerdown", onDown);
    element.addEventListener("dblclick", onDouble);
    return () => {
      element.removeEventListener("pointerdown", onDown);
      element.removeEventListener("dblclick", onDouble);
    };
  }, [
    bus,
    panel,
    ownerOf,
    canvas,
    root,
    state,
    scene,
    gripUnder,
    redraw,
    readout,
    actions,
    snapFor,
  ]);
}
