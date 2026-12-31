/** The size of the canvases a clip is redrawn on. */
import type { MixClip } from "@/modules/junction";
import { previewConfig } from "../preview.config";

const { side, pixels } = previewConfig.clipMix;

/** A clip's size and bounds with every px `k` times as large. */
export const sized = ({ width, height, scale, box }: MixClip, k: number): MixClip => ({
  width: width * k,
  height: height * k,
  scale,
  box: { x: box.x * k, y: box.y * k, width: box.width * k, height: box.height * k },
});

/**
 * How large to draw what is this large, for it to fit in one canvas: `density` times its size, or less.
 * `rounding` is what whole px can add to a side.
 */
export function shrinkFor(
  width: number,
  height: number,
  rounding: number,
  density: number,
): number {
  // Both sides are under `side`, so the rounding adds less than twice that to the area.
  const area = pixels - 2 * rounding * side;
  const most = side - rounding;
  return Math.min(density, most / width, most / height, Math.sqrt(area / (width * height)));
}
