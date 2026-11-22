import type { Micros } from "@/core";

/** `t` moved to the nearest frame of a file at `fps`, the grid the tracker reads frames on. */
export function snapToFrame(t: Micros, fps: number): Micros {
  return Math.round(Math.round((t * fps) / 1e6) * (1e6 / fps));
}
