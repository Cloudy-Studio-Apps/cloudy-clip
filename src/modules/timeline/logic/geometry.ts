import { MICROS_PER_SECOND, type Micros } from "@/core";
import { timelineConfig } from "../timeline.config";

/** Converts a timeline time to a horizontal pixel offset at the given zoom. */
export function timeToPx(time: Micros, pxPerSecond: number): number {
  return (time / MICROS_PER_SECOND) * pxPerSecond;
}

/** Converts a horizontal pixel offset to a timeline time at the given zoom. */
export function pxToTime(px: number, pxPerSecond: number): Micros {
  return Math.round((px / pxPerSecond) * MICROS_PER_SECOND);
}

/** Picks a "nice" ruler step (in seconds) so labels stay at least `minLabelPx` apart. */
export function rulerStep(
  pxPerSecond: number,
  minLabelPx: number = timelineConfig.ruler.minLabel,
): number {
  const { steps } = timelineConfig.ruler;
  for (const step of steps) if (step * pxPerSecond >= minLabelPx) return step;
  return steps.at(-1)!;
}
