import { startDrag } from "@/ui";
import type { LibraryItem, MediaDragDetail } from "./media.types";

/** Fired on `window` while media is dragged. */
export const MEDIA_DRAG_MOVE = "cloudy:media-drag-move";
/** Fired on `window` when a media drag ends (dropped or cancelled). */
export const MEDIA_DRAG_END = "cloudy:media-drag-end";
/** Fired (bubbling) on the element under the pointer when media is dropped. */
export const MEDIA_DROP = "cloudy:media-drop";

/**
 * Starts tracking a possible drag of a library item. Uses plain DOM for the ghost so dragging
 * never re-renders React. Drop targets listen for {@link MEDIA_DROP}; Escape drops nothing.
 */
export function startMediaDrag(item: LibraryItem, label: string, down: PointerEvent): void {
  let ghost: HTMLDivElement | null = null;
  let last = down;

  const detail = (): MediaDragDetail => ({
    item,
    clientX: last.clientX,
    clientY: last.clientY,
  });

  function onMove(_dx: number, _dy: number, e: PointerEvent): void {
    last = e;
    if (!ghost) {
      ghost = document.createElement("div");
      ghost.textContent = label;
      ghost.className =
        "pointer-events-none fixed left-0 top-0 z-50 max-w-48 truncate rounded-[3px] bg-primary px-2 py-1 text-sm font-bold text-primary-foreground shadow-popover";
      document.body.appendChild(ghost);
      document.body.style.cursor = "grabbing";
    }
    ghost.style.transform = `translate(${e.clientX + 12}px, ${e.clientY + 12}px)`;
    window.dispatchEvent(new CustomEvent<MediaDragDetail>(MEDIA_DRAG_MOVE, { detail: detail() }));
  }

  function finish(dropped: boolean): void {
    if (!ghost) return;
    ghost.remove();
    document.body.style.cursor = "";
    if (dropped) {
      const target = document.elementFromPoint(last.clientX, last.clientY);
      target?.dispatchEvent(
        new CustomEvent<MediaDragDetail>(MEDIA_DROP, { bubbles: true, detail: detail() }),
      );
    }
    window.dispatchEvent(new CustomEvent<MediaDragDetail>(MEDIA_DRAG_END, { detail: detail() }));
  }

  startDrag({
    event: down,
    onMove,
    onEnd(_dragged, e) {
      last = e;
      finish(true);
    },
    onCancel: () => finish(false),
  });
}
