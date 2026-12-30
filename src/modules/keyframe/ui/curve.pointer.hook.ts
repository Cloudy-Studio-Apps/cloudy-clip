import { useEffect, type MutableRefObject, type RefObject } from "react";
import { useKernel, useModule } from "@/core";
import type { MenuPoint } from "@/ui";
import { keyframeRef } from "../keyframe.ref";
import type { GraphState } from "../keyframe.graph.types";
import type { Grabbed, GripScene } from "../keyframe.grips.types";
import { keyBoxes } from "../logic/graph";
import { keysInBox, refId } from "../logic/picking";
import { startBoxSelect } from "./box.gesture";
import { saveEdit, startGripDrag } from "./grip.drag";
import { useCurrentOwnerOf } from "./owner.hook";
import { useKeySnap } from "./snap.hook";

/**
 * The graph's presses: on one of `GRIPS`, what it selects and then a drag of it, saved as one step on
 * release; on empty plane, a rubber band. Any press lets go of the picked handle, unless it is on one.
 * Where the pointer is goes in `state.pointer`, and `look` finds the spot under it, at most once a frame.
 * `scene` gives the graph as it is on screen, `gripUnder` what is there at a point, and a drag shows
 * through `state.preview`.
 */
export function useCurvePointer(
  canvas: RefObject<HTMLCanvasElement | null>,
  root: RefObject<HTMLElement | null>,
  state: MutableRefObject<GraphState>,
  scene: () => GripScene,
  gripUnder: (at: MenuPoint, scene: GripScene) => Grabbed | undefined,
  look: (scene: GripScene) => boolean,
  redraw: () => void,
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

    const onDown = (event: PointerEvent) => {
      state.current = { ...state.current, pointer: undefined };
      if (event.button !== 0) return;
      const now = scene();
      const additive = event.ctrlKey || event.metaKey || event.shiftKey;
      const hit = gripUnder(event, now);
      view.setState({ handle: null });
      if (hit) {
        if (!hit.grip.press(hit.spot, panel, additive)) return;
        const { selection } = view.getState();
        startGripDrag({
          ...hit,
          event,
          scene: { ...now, selection: new Set(selection.map(refId)) },
          panel,
          state,
          redraw,
          snap: snapFor(selection),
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
          view.setState({
            selection: additive
              ? [
                  ...selection,
                  ...picked.filter((f) => !selection.some((s) => refId(s) === refId(f))),
                ]
              : picked,
          });
        },
      });
    };

    let frame = 0;
    // Not with a button down: what is being dragged stays the one under the pointer.
    const onMove = ({ buttons, clientX, clientY }: PointerEvent) => {
      if (buttons !== 0) return;
      state.current = { ...state.current, pointer: { clientX, clientY } };
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        if (look(scene())) redraw();
      });
    };
    const onLeave = () => {
      const { hovered } = state.current;
      state.current = { ...state.current, pointer: undefined, hovered: undefined };
      if (hovered !== undefined) redraw();
    };

    element.addEventListener("pointerdown", onDown);
    element.addEventListener("pointermove", onMove);
    // A release leaves the pointer where it is: it is over something again without moving.
    element.addEventListener("pointerup", onMove);
    element.addEventListener("pointerleave", onLeave);
    return () => {
      element.removeEventListener("pointerdown", onDown);
      cancelAnimationFrame(frame);
      element.removeEventListener("pointermove", onMove);
      element.removeEventListener("pointerup", onMove);
      element.removeEventListener("pointerleave", onLeave);
    };
  }, [bus, panel, ownerOf, canvas, root, state, scene, gripUnder, look, redraw, snapFor]);
}
