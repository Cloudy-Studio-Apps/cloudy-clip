/**
 * Hands a press on something drawn over the selected picture's box to the part of the box under the
 * pointer, as if nothing covered it. False when the box isn't there.
 */
export function pressBox(event: PointerEvent): boolean {
  const part = document
    .elementsFromPoint(event.clientX, event.clientY)
    .find((element) => element.matches("[data-transform-overlay] [data-handle]"));
  part?.dispatchEvent(new PointerEvent(event.type, event));
  return part !== undefined;
}
