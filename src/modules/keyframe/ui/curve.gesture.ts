import { MICROS_PER_SECOND } from "@/core";
import { clampDelta } from "../logic/moves";
import { refId } from "../logic/picking";
import { snapMove } from "../logic/snap";
import { startDrag } from "@/ui";
import type { CurveDragOptions, CurveDragState } from "../keyframe.graph.types";

/**
 * Drags the selected keys of the graph in time and value, each by its own scale. Shift keeps the
 * axis with the larger movement. Time snaps like `startKeyDrag` (Ctrl turns targets off). The state is handed to `onPreview` once per animation frame and
 * to `onDrop` on release; nothing is written here. Escape cancels.
 */
export function startCurveDrag({
  event,
  pxPerSecond,
  keys,
  snap,
  onPreview,
  onDrop,
  onClick,
}: CurveDragOptions): void {
  const moved = keys.map((k) => k.moved);
  let state: CurveDragState = { delta: 0, values: new Map() };

  startDrag({
    event,
    perFrame: true,
    onMove(dx, dy, e) {
      if (e.shiftKey) {
        if (Math.abs(dx) >= Math.abs(dy)) dy = 0;
        else dx = 0;
      }
      let delta = 0;
      if (dx !== 0) {
        const { targets, frame } = snap(e.ctrlKey || e.metaKey);
        const wanted = clampDelta(moved, Math.round((dx / pxPerSecond) * MICROS_PER_SECOND));
        const times = moved.map((m) => m.time);
        delta = clampDelta(moved, snapMove(wanted, times, targets, pxPerSecond, frame));
      }
      const values = new Map<string, number>();
      if (dy !== 0) {
        for (const k of keys) {
          const raw = k.scale.toValue(k.scale.toY(k.value) + dy);
          const next = Math.min(k.max ?? Infinity, Math.max(k.min ?? -Infinity, raw));
          if (next !== k.value) values.set(refId(k.ref), next);
        }
      }
      state = { delta, values };
      onPreview(state);
    },
    onEnd(dragged) {
      if (!dragged) onClick?.();
      else if (state.delta !== 0 || state.values.size > 0) onDrop(state);
      else onPreview(undefined);
    },
    onCancel: () => onPreview(undefined),
  });
}
