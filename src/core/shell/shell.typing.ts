/** What a key press is for: text being typed, or a shortcut. */

/** Whether a key event comes from a field the user is typing in. */
export function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  );
}

/**
 * Whether a key press may run a shortcut: not one held down (one press does one thing), not while
 * typing, and not with a dialog open, which covers what the shortcut would change.
 */
export function isShortcut(event: KeyboardEvent): boolean {
  return (
    !event.repeat &&
    !isTyping(event.target) &&
    document.querySelector('[aria-modal="true"]') === null
  );
}
