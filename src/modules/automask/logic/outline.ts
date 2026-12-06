import type { Micros } from "@/core";
import type { Vec2 } from "@/modules/project";
import type { Outline, PathFrame } from "../automask.types";
import { fitHandles } from "./fit";
import { resample } from "./resample";

/**
 * Every outline that has an object as path frames with `n` points, in mask space: the picture's
 * own 0..1 turned into output px from its center (`fitted` is its size in the frame). Points line
 * up from one frame to the next. `at` maps a file time to the time of its keys.
 */
export function pathFrames(
  outlines: Outline[],
  n: number,
  fitted: { width: number; height: number },
  at: (source: Micros) => Micros,
): PathFrame[] {
  const frames: PathFrame[] = [];
  let previous: Vec2[] | null = null;
  for (const outline of outlines) {
    if (outline.points.length < 3) continue;
    const ring = outline.points.map(([u, v]) => ({
      x: (u - 0.5) * fitted.width,
      y: (v - 0.5) * fitted.height,
    }));
    previous = resample(ring, n, previous);
    frames.push({ at: at(outline.atUs), points: fitHandles(previous) });
  }
  return frames.sort((a, b) => a.at - b.at);
}
