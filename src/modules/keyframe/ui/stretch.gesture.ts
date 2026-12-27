import { MICROS_PER_SECOND } from "@/core";
import { stretchFactor } from "../logic/stretch";
import { startDrag } from "@/ui";
import type { StretchOptions } from "../keyframe.types";

/** Smallest factor a stretch drag shows, so the keys never fold onto one point on screen. */
const LEAST = 0.01;

/**
 * Stretches the selection from the end opposite the grabbed one. On move, `onPreview` gets the
 * factor (the grabbed end follows the pointer); on release, `onDrop` gets it once. Escape cancels.
 */
export function startStretch({
  event,
  pxPerSecond,
  anchor,
  grabbed,
  onPreview,
  onDrop,
}: StretchOptions): void {
  let factor = 1;
  startDrag({
    event,
    threshold: 0,
    onMove(dx) {
      const pointer = grabbed + (dx / pxPerSecond) * MICROS_PER_SECOND;
      const raw = stretchFactor(anchor, grabbed, pointer);
      factor = Math.abs(raw) < LEAST ? Math.sign(raw || 1) * LEAST : raw;
      onPreview(factor);
    },
    onEnd() {
      onPreview(undefined);
      if (factor !== 1) onDrop(factor);
    },
    onCancel: () => onPreview(undefined),
  });
}
