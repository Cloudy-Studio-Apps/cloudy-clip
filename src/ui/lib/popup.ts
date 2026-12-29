/**
 * Whether an event's target is inside an open menu, popover or floating panel, which is drawn on
 * `document.body`, away from what opened it. A modal dialog isn't one: it is a place of its own.
 */
export const inPopup = (target: EventTarget | null): boolean =>
  target instanceof Element &&
  target.closest('[role=menu], [role=dialog]:not([aria-modal="true"])') !== null;
