/** Times on a frame grid: each frame's own time, without the drift of adding frame lengths. */
import { MICROS_PER_SECOND, type Micros } from "@/core";
import { projectConfig } from "../project.config";

/** When frame `n` starts at `fps`: what export draws. */
export function frameTime(n: number, fps: number): Micros {
  return Math.round((n * MICROS_PER_SECOND) / fps);
}

/** The frame time closest to `time`. */
export function nearestFrame(time: Micros, fps: number): Micros {
  return frameTime(Math.round((time * fps) / MICROS_PER_SECOND), fps);
}

/** `by` frames from `time`, never under 0. From between two frames, the first step lands on the next one that way. */
export function stepFrames(time: Micros, by: number, fps: number): Micros {
  const exact = (time * fps) / MICROS_PER_SECOND;
  let from = Math.round(exact);
  if (Math.abs(time - frameTime(from, fps)) > projectConfig.frames.slack) {
    from = by > 0 ? Math.floor(exact) : Math.ceil(exact);
  }
  return frameTime(Math.max(0, from + by), fps);
}
