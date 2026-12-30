import { useStore } from "zustand";
import { dismiss, hold, notificationsStore, release } from "@/core";
import { Button, cn } from "@/ui";

/** The colored edge that tells toasts apart at a glance. */
const LEVEL_STYLE = {
  info: "border-l-primary",
  success: "border-l-ice-300",
  error: "border-l-destructive",
} as const;

/** Transient toasts in the bottom-right corner. Click one to dismiss it; one may carry a button. */
export function Notifications() {
  const items = useStore(notificationsStore, (s) => s.items);
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-80 flex-col gap-2">
      {items.map((n) => (
        <div
          key={n.id}
          role="status"
          // Its time waits while the pointer or the focus is on it.
          onPointerEnter={() => hold(n.id)}
          onPointerLeave={({ currentTarget }) => {
            if (!currentTarget.contains(document.activeElement)) release(n.id);
          }}
          onFocus={() => hold(n.id)}
          onBlur={({ currentTarget, relatedTarget }) => {
            const stays = currentTarget.contains(relatedTarget) || currentTarget.matches(":hover");
            if (!stays) release(n.id);
          }}
          className={cn(
            "pointer-events-auto flex items-center gap-2 rounded-sm border border-l-[3px] border-border bg-popover text-sm text-foreground shadow-popover",
            LEVEL_STYLE[n.level],
          )}
        >
          <button
            type="button"
            title="Dismiss"
            className="min-w-0 flex-1 cursor-pointer px-3 py-2 text-left"
            onClick={() => dismiss(n.id)}
          >
            {n.message}
          </button>
          {n.action && (
            <Button
              size="sm"
              className="mr-1.5"
              onClick={() => {
                n.action?.run();
                dismiss(n.id);
              }}
            >
              {n.action.label}
            </Button>
          )}
        </div>
      ))}
    </div>
  );
}
