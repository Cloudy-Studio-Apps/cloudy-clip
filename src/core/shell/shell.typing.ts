/** What a key press is for: text being typed, or a shortcut. */

/** The keys that move a slider. Any other pressed on one is a shortcut: there is no text in it. */
const SLIDER_KEYS = /^(Arrow|Page|Home$|End$)/;

const isSlider = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.getAttribute("role") === "slider" ||
    (target.tagName === "INPUT" && "type" in target && target.type === "range"));

/** Whether a key event comes from a field the user is typing in. */
export function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    !isSlider(target) &&
    (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  );
}

/**
 * Whether a key press may run a shortcut: not one held down (one press does one thing) unless the
 * shortcut `repeats`, not while typing or moving a slider, and not with a dialog open, which covers
 * what the shortcut would change, or a form that keeps the keyboard while it is (`data-own-keys`),
 * wherever the focus is.
 */
export function isShortcut(event: KeyboardEvent, repeats = false): boolean {
  return (
    (repeats || !event.repeat) &&
    !isTyping(event.target) &&
    !(isSlider(event.target) && SLIDER_KEYS.test(event.key)) &&
    document.querySelector('[aria-modal="true"], [data-own-keys]') === null
  );
}
