import type { PathPoint } from "@/modules/project";
import type { PathFrame } from "../automask.types";

/** The places of a point that move the curve: itself and the ends of its two handles. */
const spots = (p: PathPoint) => [
  [p.x, p.y],
  [p.x + p.inX, p.y + p.inY],
  [p.x + p.outX, p.y + p.outY],
];

/** The most any point or handle end of `frame` is from where keys at `a` and `b` would put it at `at`. */
function drift(a: PathFrame, b: PathFrame, frame: PathFrame): number {
  const t = (frame.at - a.at) / (b.at - a.at);
  let worst = 0;
  frame.points.forEach((p, i) => {
    const from = spots(a.points[i]!);
    const to = spots(b.points[i]!);
    spots(p).forEach(([x, y], k) => {
      const mx = from[k]![0]! + (to[k]![0]! - from[k]![0]!) * t;
      const my = from[k]![1]! + (to[k]![1]! - from[k]![1]!) * t;
      worst = Math.max(worst, Math.hypot(x! - mx, y! - my));
    });
  });
  return worst;
}

/**
 * The frames worth a key: the first and last, and each one needed so that interpolating between
 * the kept neighbours stays within `tolerancePx` of every frame between them. `frames` is in time
 * order.
 */
export function thinKeys(frames: PathFrame[], tolerancePx: number): PathFrame[] {
  if (frames.length < 3) return frames;
  const kept = [frames[0]!];
  let anchor = 0;
  for (let end = 2; end < frames.length; end++) {
    const fits = frames
      .slice(anchor + 1, end)
      .every((f) => drift(frames[anchor]!, frames[end]!, f) <= tolerancePx);
    if (!fits) {
      anchor = end - 1;
      kept.push(frames[anchor]!);
    }
  }
  kept.push(frames[frames.length - 1]!);
  return kept;
}
