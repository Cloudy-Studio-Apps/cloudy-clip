import { MICROS_PER_SECOND } from "@/core";
import { clampFactor, stretchFactor } from "../logic/stretch";
import { startDrag } from "@/ui";
import type { StretchOptions } from "../keyframe.types";

/**
 * Stretches the selection from the end opposite the grabbed one. On move, `onPreview` gets the
 * factor (the grabbed end follows the pointer, and no key leaves its owner); on release, `onDrop`
 * gets it once. Escape cancels.
 */
export function startStretch({
  event,
  pxPerSecond,
  anchor,
  grabbed,
  keys,
  onPreview,
  onDrop,
}: StretchOptions): void {
  let factor = 1;
  startDrag({
    event,
    threshold: 0,
    onMove(dx) {
      const pointer = grabbed + (dx / pxPerSecond) * MICROS_PER_SECOND;
      factor = clampFactor(keys, anchor, stretchFactor(anchor, grabbed, pointer));
      onPreview(factor);
    },
    onEnd() {
      onPreview(undefined);
      if (factor !== 1) onDrop(factor);
    },
    onCancel: () => onPreview(undefined),
  });
}
