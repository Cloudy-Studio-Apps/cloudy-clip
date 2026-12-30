/** Severity of a notification. */
export type NotificationLevel = "info" | "success" | "error";

/** The one thing a notification offers to do, e.g. Undo. */
export interface NotificationAction {
  label: string;
  run(): void;
}

/** A short, transient message shown to the user. */
export interface Notification {
  id: number;
  level: NotificationLevel;
  message: string;
  action?: NotificationAction;
}

/** State of the notification store. */
export interface NotificationsState {
  items: Notification[];
}
