import { MICROS_PER_SECOND } from "@/core";
import { stretchFactor } from "../logic/stretch";
import { startDrag } from "@/ui";
import type { StretchOptions } from "../keyframe.types";
import { keyframeConfig } from "../keyframe.config";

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
      const { least } = keyframeConfig.stretch;
      factor = Math.abs(raw) < least ? Math.sign(raw || 1) * least : raw;
      onPreview(factor);
    },
    onEnd() {
      onPreview(undefined);
      if (factor !== 1) onDrop(factor);
    },
    onCancel: () => onPreview(undefined),
  });
}
