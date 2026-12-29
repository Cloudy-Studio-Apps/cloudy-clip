/** Times on a file's frame grid, the one the tracker reads frames on. */
import type { Micros } from "@/core";
import { frameTime, nearestFrame } from "@/modules/project";

/** `t` on the frame grid within `lo..hi`, `hi` exclusive (no frame starts at a span's end): the nearest frame, else the last frame before `hi` or the first at or after `lo`. */
export function snapWithin(t: Micros, fps: number, lo: Micros, hi: Micros): Micros {
  const s = nearestFrame(t, fps);
  if (s >= hi) return frameTime(Math.ceil((hi * fps) / 1e6) - 1, fps);
  if (s < lo) return frameTime(Math.ceil((lo * fps) / 1e6), fps);
  return s;
}
