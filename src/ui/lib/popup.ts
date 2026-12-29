const POPUP = '[role=menu], [role=dialog]:not([aria-modal="true"])';

/**
 * Whether an event's target is inside an open menu, popover or floating panel, which is drawn on
 * `document.body`, away from what opened it. A modal dialog isn't one: it is a place of its own.
 */
export const inPopup = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest(POPUP) !== null;

/**
 * The popups opened from inside `popup`: each is added at the end of `document.body` as it opens, and
 * a press anywhere else closes `popup` first.
 */
export const popupsOver = (popup: Element): Element[] =>
  [...document.querySelectorAll(POPUP)].filter(
    (other) => popup.compareDocumentPosition(other) === Node.DOCUMENT_POSITION_FOLLOWING,
  );
