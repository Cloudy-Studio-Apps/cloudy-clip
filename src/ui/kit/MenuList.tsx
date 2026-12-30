import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { cn } from "../lib/cn";
import type { MenuItem } from "./kit.types";

interface MenuListProps {
  items: readonly MenuItem[];
  /** Fires after an entry was picked, at any depth. */
  onClose(): void;
}

/** Space kept between a submenu and the window's edges. */
const EDGE = 6;
/** Space between a submenu and its entry. */
const BESIDE = 4;

/**
 * Puts a submenu beside its entry, inside the window: to the left when there's no room on the
 * right, and higher near the bottom. Fixed, so a list that scrolls doesn't clip it.
 */
function placeSubmenu(box: HTMLDivElement | null): void {
  const entry = box?.parentElement?.getBoundingClientRect();
  if (!box || !entry) return;
  const { width, height } = box.getBoundingClientRect();
  const beside = entry.right + BESIDE;
  const left = beside + width > window.innerWidth - EDGE ? entry.left - BESIDE - width : beside;
  const top = Math.min(entry.top, window.innerHeight - EDGE - height);
  box.style.left = `${Math.max(EDGE, left)}px`;
  box.style.top = `${Math.max(EDGE, top)}px`;
}

/**
 * The entries of a menu. An entry with `items` opens a submenu to its right (its left when that
 * would leave the window), on hover or click. One with `content` is drawn as that instead. A list
 * taller than the window scrolls.
 */
export function MenuList({ items, onClose }: MenuListProps) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    // 28px: the window's edges, and the padding and border of the floating panel around the list.
    <div
      role="menu"
      className="flex max-h-[calc(100vh-28px)] min-w-44 flex-col overflow-y-auto overscroll-contain [&_[role=menuitem]]:-outline-offset-2"
      // An open submenu doesn't follow its entry, so it closes.
      onScroll={() => setOpen(null)}
    >
      {items.map((item, index) => {
        const nested = item.items !== undefined;
        const expanded = nested && !item.disabled && open === item.label;
        const before = items[index - 1]?.group;
        const newGroup = before !== undefined && item.group !== before;
        return (
          <div key={item.label} onPointerEnter={() => setOpen(nested ? item.label : null)}>
            {newGroup && <div className="mx-1 my-1 border-t border-dashed border-border-strong" />}
            {item.content !== undefined ? (
              <div role="group" aria-label={item.label}>
                {item.content}
              </div>
            ) : (
              <button
                type="button"
                role="menuitem"
                disabled={item.disabled}
                aria-haspopup={nested ? "menu" : undefined}
                aria-expanded={nested ? expanded : undefined}
                className={cn(
                  "w-full cursor-pointer rounded-xs px-2 py-1 text-left text-sm hover:bg-hover disabled:cursor-default disabled:hover:bg-transparent",
                  item.destructive ? "text-destructive" : "text-foreground",
                  expanded && "bg-hover",
                )}
                onClick={() => {
                  if (nested) return setOpen(expanded ? null : item.label);
                  onClose();
                  item.onSelect?.();
                }}
              >
                {/* Only this line dims: the hint says why, and must read. */}
                <span className={cn("flex items-center gap-2", item.disabled && "opacity-50")}>
                  {item.icon && (
                    <item.icon
                      aria-hidden
                      className={cn(
                        "size-3.5 shrink-0",
                        !item.destructive && "text-muted-foreground",
                      )}
                    />
                  )}
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {item.shortcut && (
                    <span className="ml-3 shrink-0 font-mono text-xs text-subtle-foreground">
                      {item.shortcut}
                    </span>
                  )}
                  {nested && <ChevronRight aria-hidden className="size-3.5 shrink-0" />}
                </span>
                {item.hint && (
                  <span
                    className={cn("block text-xs text-muted-foreground", item.icon && "pl-[22px]")}
                  >
                    {item.hint}
                  </span>
                )}
              </button>
            )}
            {expanded && (
              <div
                ref={placeSubmenu}
                className="fixed left-0 top-0 z-10 rounded-sm border border-border-strong bg-popover p-1 shadow-popover"
              >
                <MenuList items={item.items!} onClose={onClose} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
