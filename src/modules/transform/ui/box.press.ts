import { transformConfig } from "../transform.config";

const { overlay } = transformConfig.selectors;

/** Sends a copy of a press to the first element under the pointer that matches; false when none does. */
function passTo(selector: string, event: PointerEvent): boolean {
  const under = document
    .elementsFromPoint(event.clientX, event.clientY)
    .find((element) => element.matches(selector));
  under?.dispatchEvent(new PointerEvent(event.type, event));
  return under !== undefined;
}

/**
 * Hands a press on something drawn over the selected picture's box to the part of the box under the
 * pointer, as if nothing covered it. False when the box isn't there.
 */
export const pressBox = (event: PointerEvent): boolean => passTo(`${overlay} [data-handle]`, event);

/** Hands a press on something drawn over the pictures to the canvas tools, which take the top-most one there. */
export const pressPicture = (event: PointerEvent): boolean => passTo(overlay, event);
