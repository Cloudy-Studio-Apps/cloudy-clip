/** Whether an event's target is inside an open menu, which is drawn on `document.body`, away from what opened it. */
export const inMenu = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest("[role=menu]") !== null;
