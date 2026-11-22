import type { Micros } from "@/core";

/** `t` moved to the nearest frame of a file at `fps`, the grid the tracker reads frames on. */
export function snapToFrame(t: Micros, fps: number): Micros {
  return Math.round(Math.round((t * fps) / 1e6) * (1e6 / fps));
}

/** `t` on the frame grid within `lo..hi`: the nearest frame, else the last frame at or before `hi` or the first at or after `lo`. */
export function snapWithin(t: Micros, fps: number, lo: Micros, hi: Micros): Micros {
  const at = (frame: number) => Math.round(frame * (1e6 / fps));
  const s = snapToFrame(t, fps);
  if (s > hi) return at(Math.floor((hi * fps) / 1e6));
  if (s < lo) return at(Math.ceil((lo * fps) / 1e6));
  return s;
}
