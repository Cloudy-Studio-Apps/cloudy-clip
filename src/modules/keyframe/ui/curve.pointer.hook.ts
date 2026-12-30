import { useEffect, type MutableRefObject, type RefObject } from "react";
import { useKernel, useModule } from "@/core";
import { keyframeRef } from "../keyframe.ref";
import type { GraphState } from "../keyframe.graph.types";
import type { GripScene } from "../keyframe.grips.types";
import { keyBoxes } from "../logic/graph";
import { gripAt } from "../logic/grips";
import { keysInBox, refId } from "../logic/picking";
import { startBoxSelect } from "./box.gesture";
import { saveEdit, startGripDrag } from "./grip.drag";
import { GRIPS } from "./grips";
import { useCurrentOwnerOf } from "./owner.hook";
import { useKeySnap } from "./snap.hook";

/**
 * The graph's presses: on one of `GRIPS`, what it selects and then a drag of it, saved as one step on
 * release; on empty plane, a rubber band. `scene` gives the graph as it is on screen, and a drag
 * shows through `state.preview`.
 */
export function useCurvePointer(
  canvas: RefObject<HTMLCanvasElement | null>,
  root: RefObject<HTMLElement | null>,
  state: MutableRefObject<GraphState>,
  scene: () => GripScene,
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
      if (event.button !== 0) return;
      const rect = element.getBoundingClientRect();
      const now = scene();
      const additive = event.ctrlKey || event.metaKey || event.shiftKey;
      const hit = gripAt(now, GRIPS, event.clientX - rect.left, event.clientY - rect.top);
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
      const boxes = keyBoxes(now, rect);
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

    element.addEventListener("pointerdown", onDown);
    return () => element.removeEventListener("pointerdown", onDown);
  }, [bus, panel, ownerOf, canvas, root, state, scene, redraw, snapFor]);
}
