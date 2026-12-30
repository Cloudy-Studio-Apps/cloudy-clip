/** The numbers of the toasts. */
export const notificationsConfig = {
  /** Toasts on screen at once; an older one goes first. */
  maxVisible: 4,
  /** How long a toast stays, in ms. */
  dismissAfterMs: 4_000,
  /** How long one with a button stays, in ms: time to read it and reach the button, also by Tab. */
  actionDismissAfterMs: 10_000,
} as const;
