import type { Cut } from "@/modules/junction";
import { startDrag } from "@/ui";
import type { PresetGestureHandlers } from "../transition.types";

/**
 * Tracks a press on a preset tile: a click calls `onClick`; a drag shows a ghost labelled `label`
 * under the pointer (plain DOM, no React renders), hands over to the cut's preview while one is
 * under it and, released over a cut, calls `onDrop`. Released anywhere else, or on Escape, it does nothing.
 */
export function startPresetDrag(
  down: PointerEvent,
  label: string,
  handlers: PresetGestureHandlers,
): void {
  let ghost: HTMLDivElement | null = null;
  let hovered: Cut | null = null;

  function setHovered(cut: Cut | null): void {
    const same = hovered?.left.id === cut?.left.id && hovered?.right.id === cut?.right.id;
    if (same) return;
    hovered = cut;
    handlers.onHover(cut);
  }

  function onMove(_dx: number, _dy: number, e: PointerEvent): void {
    if (!ghost) {
      ghost = document.createElement("div");
      ghost.textContent = label;
      ghost.className =
        "pointer-events-none fixed left-0 top-0 z-50 rounded-sm bg-primary px-2 py-1 text-sm font-bold text-primary-foreground shadow-popover";
      document.body.appendChild(ghost);
      document.body.style.cursor = "grabbing";
    }
    ghost.style.transform = `translate(${e.clientX + 12}px, ${e.clientY + 12}px)`;
    setHovered(handlers.cutAt(e.clientX, e.clientY));
    ghost.hidden = hovered !== null;
  }

  function clear(): void {
    if (!ghost) return;
    ghost.remove();
    document.body.style.cursor = "";
  }

  startDrag({
    event: down,
    onMove,
    onEnd(dragged, e) {
      clear();
      if (!dragged) return handlers.onClick();
      const target = handlers.cutAt(e.clientX, e.clientY);
      if (target) handlers.onDrop(target);
      setHovered(null);
    },
    onCancel() {
      clear();
      setHovered(null);
    },
  });
}
