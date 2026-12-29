import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "../lib/cn";
import { popupsOver } from "../lib/popup";

interface DialogProps {
  title: string;
  onClose(): void;
  children: ReactNode;
  /** The buttons along the bottom. */
  footer?: ReactNode;
  /** `wide` for a dialog that lays things out side by side. */
  size?: "default" | "wide";
}

/**
 * A modal panel over a dim backdrop. Closes on Escape or a press outside it; Escape closes a popover
 * or menu open over it first.
 */
export function Dialog({ title, onClose, children, footer, size = "default" }: DialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  // Take focus on open and give it back on close, so Esc and Tab act on the dialog, not on
  // whatever sat under it (the start screen stops keys at its root).
  // Read during the first render, before React commits an autoFocus field inside.
  const [before] = useState(() => document.activeElement);

  useEffect(() => {
    const panel = panelRef.current;
    // An autoFocus field inside has already taken focus; leave it there.
    if (panel && !panel.contains(document.activeElement)) panel.focus();
    return () => {
      if (before instanceof HTMLElement && before.isConnected) before.focus();
    };
  }, [before]);

  // An event of its own, so a render doesn't move its listener behind that of a popover over it,
  // which would be gone by the time the dialog looked for it.
  const escape = useEffectEvent(() => {
    if (panelRef.current && popupsOver(panelRef.current).length > 0) return;
    onClose();
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") escape();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return createPortal(
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/50"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          "outline-none flex max-h-[90vh] flex-col rounded-sm border border-border-strong bg-popover shadow-popover",
          size === "wide" ? "w-[720px]" : "w-[360px]",
        )}
      >
        <h2 className="border-b border-border px-3.5 py-2.5 font-hand text-md font-bold">
          {title}
        </h2>
        <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto p-3.5">{children}</div>
        {footer && (
          <div className="flex justify-end gap-2 border-t border-border px-3.5 py-2.5">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
