import { useEffect, type MutableRefObject, type RefObject } from "react";
import { DRAG_PX, type MenuPoint } from "@/ui";
import type { GraphState } from "../keyframe.graph.types";
import type { Grabbed } from "../keyframe.grips.types";

/**
 * Finds what is under the pointer with no button down: the cursor, the spot drawn larger
 * (`state.hovered`) and who takes the next press. `layer` holds the curve's name, over the canvas: a key or
 * a handle under it wins, and so does a line just pressed, so the second press of a double click isn't the
 * name's, which the first one brought. Whether it is another spot than before.
 */
export function lookUnder(
  canvas: HTMLElement | null,
  layer: HTMLElement | null,
  state: { current: GraphState },
  gripUnder: (at: MenuPoint) => Grabbed | undefined,
): boolean {
  const { pointer, pressed, hovered } = state.current;
  if (!pointer || !canvas) return false;
  const hit = gripUnder(pointer);
  const id = hit?.spot.id;
  canvas.style.cursor = id === undefined ? "" : "grab";
  const still =
    pressed !== undefined &&
    Math.hypot(pointer.clientX - pressed.clientX, pointer.clientY - pressed.clientY) < DRAG_PX;
  const over = hit !== undefined && (hit.grip.id !== "line" || still);
  layer?.toggleAttribute("data-grip-over", over);
  state.current = { ...state.current, hovered: id, pressed: still ? pressed : undefined };
  return id !== hovered;
}

/** Follows the pointer over the graph and the layer of its name: `look` runs at most once a frame. */
export function useCurveHover(
  canvas: RefObject<HTMLCanvasElement | null>,
  layer: RefObject<HTMLElement | null>,
  state: MutableRefObject<GraphState>,
  look: () => boolean,
  redraw: () => void,
): void {
  useEffect(() => {
    const element = canvas.current;
    const over = layer.current;
    if (!element || !over) return;
    let frame = 0;
    const onDown = ({ clientX, clientY }: PointerEvent) => {
      state.current = {
        ...state.current,
        pointer: undefined,
        pressed: { clientX, clientY },
      };
      // Before the name shows, which is as soon as the press selects.
      over.setAttribute("data-grip-over", "");
    };
    // Not with a button down: what is being dragged stays the one under the pointer.
    const onMove = ({ buttons, clientX, clientY }: PointerEvent) => {
      if (buttons !== 0) return;
      state.current = { ...state.current, pointer: { clientX, clientY } };
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        if (look()) redraw();
      });
    };
    const onLeave = () => {
      const { hovered } = state.current;
      state.current = { ...state.current, pointer: undefined, hovered: undefined };
      if (hovered !== undefined) redraw();
    };
    // A finger is gone once it lets go: its next press may be the name's.
    const onGone = () => over.removeAttribute("data-grip-over");

    element.addEventListener("pointerdown", onDown);
    element.addEventListener("pointerleave", onGone);
    for (const area of [element, over]) {
      area.addEventListener("pointermove", onMove);
      // A release leaves the pointer where it is: it is over something again without moving.
      area.addEventListener("pointerup", onMove);
      area.addEventListener("pointerleave", onLeave);
    }
    return () => {
      cancelAnimationFrame(frame);
      element.removeEventListener("pointerdown", onDown);
      element.removeEventListener("pointerleave", onGone);
      for (const area of [element, over]) {
        area.removeEventListener("pointermove", onMove);
        area.removeEventListener("pointerup", onMove);
        area.removeEventListener("pointerleave", onLeave);
      }
    };
  }, [canvas, layer, state, look, redraw]);
}
