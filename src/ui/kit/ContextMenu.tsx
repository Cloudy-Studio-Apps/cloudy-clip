import { useEffect, useLayoutEffect, useRef, useState, type ReactElement } from "react";
import { createPortal } from "react-dom";
import { isTab } from "../lib/keys";
import { popupsOver } from "../lib/popup";
import { kitConfig } from "./kit.config";
import type { MenuItem, MenuPoint } from "./kit.types";
import { MenuList } from "./MenuList";

interface ContextMenuProps {
  /** A list, or a function asked when the menu opens, with where the click landed. */
  items: readonly MenuItem[] | ((point: MenuPoint) => readonly MenuItem[]);
  /** A press outside is closing the menu. It runs before what is under the press, which still gets it. */
  onPressOutside?(event: PointerEvent): void;
  /** Room left between the press and the menu, in px: with none under the press, it opens over it. */
  gap?: number;
  /** The element that is right-clicked. */
  children: ReactElement;
}

const { edge } = kitConfig.menu;

/**
 * A menu at the pointer, opened by a right click on its child. It stays inside the window. Tab goes into it,
 * Shift+Tab from its end, and closing it gives the focus back. A menu or popover opened from inside it is
 * part of it, as in `Popover`.
 */
export function ContextMenu({ items, onPressOutside, gap = 0, children }: ContextMenuProps) {
  const [open, setOpen] = useState<{ x: number; y: number; items: readonly MenuItem[] } | null>(
    null,
  );
  const panel = useRef<HTMLDivElement>(null);
  /** What had the focus when Tab took it into the menu. */
  const before = useRef<Element | null>(null);

  useLayoutEffect(() => {
    const box = panel.current;
    if (!open || !box) return;
    const { width, height } = box.getBoundingClientRect();
    box.style.left = `${Math.max(edge, Math.min(open.x, window.innerWidth - width - edge))}px`;
    const most = window.innerHeight - height - edge;
    const under = open.y + gap;
    const top = gap > 0 && under > most ? open.y - gap - height : Math.min(under, most);
    box.style.top = `${Math.max(edge, top)}px`;
  }, [open, gap]);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (panel.current?.contains(target)) return;
      if (panel.current && popupsOver(panel.current).some((popup) => popup.contains(target)))
        return;
      onPressOutside?.(event);
      setOpen(null);
    };
    const onKey = (event: KeyboardEvent) => {
      const box = panel.current;
      // The keys are for what was opened from inside it.
      if (box && popupsOver(box).length > 0) return;
      if (isTab(event) && box && !box.contains(document.activeElement)) {
        before.current ??= document.activeElement;
        const last = [...box.querySelectorAll<HTMLElement>("button:enabled")].at(-1);
        if (event.shiftKey && last) {
          event.preventDefault();
          last.focus();
          // The browser's own Tab goes on from here, to the first entry.
        } else box.focus();
      }
      if (event.key !== "Escape") return;
      // The menu's own Escape: it doesn't also reach what listens on `window`.
      event.stopPropagation();
      setOpen(null);
    };
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onPressOutside]);

  // Focus left with the menu goes back to what had it.
  useLayoutEffect(() => {
    if (!open) return;
    return () => {
      const { current } = before;
      before.current = null;
      if (document.activeElement === document.body && current instanceof HTMLElement) {
        current.focus();
      }
    };
  }, [open]);

  return (
    <>
      <div
        className="contents"
        onContextMenu={(event) => {
          event.preventDefault();
          event.stopPropagation();
          const { clientX, clientY } = event;
          const shown = typeof items === "function" ? items({ clientX, clientY }) : items;
          if (shown.length > 0) setOpen({ x: event.clientX, y: event.clientY, items: shown });
        }}
      >
        {children}
      </div>
      {open &&
        createPortal(
          <div
            ref={panel}
            role="menu"
            tabIndex={-1}
            className="fixed z-50 min-w-40 outline-none rounded-sm border border-border-strong bg-popover p-1 shadow-popover"
            style={{ left: open.x, top: open.y }}
          >
            <MenuList items={open.items} onClose={() => setOpen(null)} />
          </div>,
          document.body,
        )}
    </>
  );
}
