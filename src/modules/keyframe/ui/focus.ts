/** Takes the focus into a popover, so the keyboard reaches its pictures: the ref of the box around them. */
export const focusFirst = (box: HTMLElement | null) =>
  box?.querySelector<HTMLElement>("button:enabled")?.focus();
