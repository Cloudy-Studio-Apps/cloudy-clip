import { startDrag } from "@/ui";
import { timelineConfig } from "../timeline.config";

/**
 * Tracks a press on a create tile: a click calls `onClick`, a drag shows a ghost labelled `label`
 * under the pointer (plain DOM, no React renders) and calls `onDrop` with where it was released. Escape drops nothing.
 */
export function startCreateDrag(
  down: PointerEvent,
  label: string,
  handlers: { onClick(): void; onDrop(clientX: number, clientY: number): void },
): void {
  let ghost: HTMLDivElement | null = null;

  function onMove(_dx: number, _dy: number, e: PointerEvent): void {
    if (!ghost) {
      ghost = document.createElement("div");
      ghost.textContent = label;
      ghost.className =
        "pointer-events-none fixed left-0 top-0 z-50 rounded-sm bg-primary px-2 py-1 text-sm font-bold text-primary-foreground shadow-popover";
      document.body.appendChild(ghost);
      document.body.style.cursor = "grabbing";
    }
    const { ghostOffset } = timelineConfig.create;
    ghost.style.transform = `translate(${e.clientX + ghostOffset}px, ${e.clientY + ghostOffset}px)`;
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
      if (dragged) handlers.onDrop(e.clientX, e.clientY);
      else handlers.onClick();
    },
    onCancel: clear,
  });
}
