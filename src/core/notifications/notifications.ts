import { createStore } from "zustand/vanilla";
import { notificationsConfig } from "./notifications.config";
import type {
  NotificationAction,
  NotificationLevel,
  NotificationsState,
} from "./notifications.types";

let nextId = 1;

/** Ephemeral store of on-screen notifications (toasts). */
export const notificationsStore = createStore<NotificationsState>()(() => ({ items: [] }));

/** The running time of each toast. */
const timers = new Map<number, ReturnType<typeof setTimeout>>();

/** Stops a notification's time, while the user is on it. */
export function hold(id: number): void {
  clearTimeout(timers.get(id));
  timers.delete(id);
}

/** Starts a notification's time again, from the whole of it. */
export function release(id: number): void {
  const shown = notificationsStore.getState().items.find((n) => n.id === id);
  if (!shown) return;
  hold(id);
  const { dismissAfterMs, actionDismissAfterMs } = notificationsConfig;
  const after = shown.action ? actionDismissAfterMs : dismissAfterMs;
  timers.set(
    id,
    setTimeout(() => dismiss(id), after),
  );
}

/** Dismisses a notification. */
export function dismiss(id: number): void {
  hold(id);
  notificationsStore.setState((s) => ({ items: s.items.filter((n) => n.id !== id) }));
}

/** Shows a notification that disappears on its own. `action` is a button on it, which also closes it. */
export function notify(
  level: NotificationLevel,
  message: string,
  action?: NotificationAction,
): void {
  const id = nextId++;
  notificationsStore.setState((s) => ({
    items: [...s.items, { id, level, message, action }].slice(-notificationsConfig.maxVisible),
  }));
  release(id);
}
