import { timelineConfig } from "../timeline.config";

/** How many times closer a wheel's `deltaY` zooms: over 1 when it turns up. */
export const wheelZoom = (deltaY: number): number =>
  Math.exp(-deltaY * timelineConfig.zoom.perWheelPixel);
