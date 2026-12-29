import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { popupsOver } from "../lib/popup";

/** What it opens from. */
type PopoverAnchor =
  | {
      /** The element that opens it; it receives the click handler and aria props. */
      trigger: ReactElement;
      at?: undefined;
      open?: boolean;
    }
  | {
      /** A place on screen instead, in client px: it is open for as long as it is mounted. */
      at: { x: number; y: number };
      trigger?: undefined;
      open?: undefined;
    };

type PopoverProps = PopoverAnchor & {
  onOpenChange?(open: boolean): void;
  /** Where it opens relative to the trigger or the place. Default `bottom`. */
  side?: "bottom" | "left" | "right";
  children: ReactNode;
};

const GAP = 6;

/**
 * A floating panel anchored to a trigger, or to a place on screen. It renders in `document.body`,
 * closes on an outside pointer press or Escape, and returns focus to the trigger (or to what had it
 * before one at a place), also when its owner closes it. Controlled with `open`, or on its own. A
 * popover or menu opened from inside it is part of it: a press there keeps it open, and Escape closes
 * that one first.
 */
export function Popover({
  trigger,
  at,
  open,
  onOpenChange,
  side = "bottom",
  children,
}: PopoverProps) {
  const [inner, setInner] = useState(false);
  const isOpen = at !== undefined || (open ?? inner);
  const anchor = useRef<HTMLSpanElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  const setOpen = useCallback(
    (next: boolean) => {
      setInner(next);
      onOpenChange?.(next);
      if (!next) anchor.current?.querySelector<HTMLElement>("button, [tabindex]")?.focus();
    },
    [onOpenChange],
  );

  useLayoutEffect(() => {
    const box = panel.current;
    if (!isOpen || !box) return;
    const place = () => {
      const from = at ? new DOMRect(at.x, at.y) : anchor.current?.getBoundingClientRect();
      if (!from) return;
      const { width, height } = box.getBoundingClientRect();
      let left =
        side === "left" ? from.left - width - GAP : side === "right" ? from.right + GAP : from.left;
      let top = side === "bottom" ? from.bottom + GAP : from.top;
      left = Math.max(GAP, Math.min(left, window.innerWidth - width - GAP));
      if (top + height > window.innerHeight - GAP) {
        top = side === "bottom" ? from.top - height - GAP : window.innerHeight - height - GAP;
      }
      box.style.left = `${left}px`;
      box.style.top = `${Math.max(GAP, top)}px`;
    };
    place();
    if (!at) return;
    // Over the place it would cover it, or leave the window, as it grows.
    const resized = new ResizeObserver(place);
    resized.observe(box);
    return () => resized.disconnect();
  }, [isOpen, side, at]);

  // Closed by its owner (an entry was chosen): focus left with the panel goes back to the trigger.
  const wasOpen = useRef(isOpen);
  useLayoutEffect(() => {
    if (wasOpen.current && !isOpen && document.activeElement === document.body) {
      anchor.current?.querySelector<HTMLElement>("button, [tabindex]")?.focus();
    }
    wasOpen.current = isOpen;
  }, [isOpen]);

  // Without a trigger the focus goes back to what had it, read before a box inside takes it.
  const [before] = useState(() => (at ? document.activeElement : null));
  useEffect(
    () => () => {
      if (document.activeElement === document.body && before instanceof HTMLElement) before.focus();
    },
    [before],
  );

  // An event of its own, so a render doesn't move its listener behind that of a popover inside it.
  const close = useEffectEvent(() => setOpen(false));
  useEffect(() => {
    if (!isOpen) return;
    const onDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (panel.current?.contains(target) || anchor.current?.contains(target)) return;
      if (panel.current && popupsOver(panel.current).some((popup) => popup.contains(target)))
        return;
      close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (panel.current && popupsOver(panel.current).length > 0) return;
      // The popover's own Escape: it doesn't also reach what listens on `window`.
      event.stopPropagation();
      close();
    };
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [isOpen]);

  return (
    <>
      {trigger && (
        <span
          ref={anchor}
          className="inline-flex"
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          onClick={() => setOpen(!isOpen)}
        >
          {trigger}
        </span>
      )}
      {isOpen &&
        createPortal(
          <div
            ref={panel}
            role="dialog"
            className="fixed z-50 rounded-sm border border-border-strong bg-popover p-1.5 text-foreground shadow-popover"
            style={{ left: 0, top: 0 }}
          >
            {children}
          </div>,
          document.body,
        )}
    </>
  );
}
