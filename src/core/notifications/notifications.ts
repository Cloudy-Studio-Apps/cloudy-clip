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

/** Dismisses a notification. */
export function dismiss(id: number): void {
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
  const { dismissAfterMs, actionDismissAfterMs } = notificationsConfig;
  setTimeout(() => dismiss(id), action ? actionDismissAfterMs : dismissAfterMs);
}
