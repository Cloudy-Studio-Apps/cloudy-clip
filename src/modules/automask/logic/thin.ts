import type { PathPoint, Vec2 } from "@/modules/project";
import type { PathFrame } from "../automask.types";

/** The most frames between two kept keys. */
const MAX_GAP = 60;

/** Samples taken along each curve between two points to measure a shape. */
const SAMPLES = 4;

/** Points along the closed curve of `points`: `SAMPLES` on each Bézier between neighbors. */
function sample(points: readonly PathPoint[]): Vec2[] {
  const out: Vec2[] = [];
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length]!;
    const [x1, y1, x2, y2] = [p.x + p.outX, p.y + p.outY, q.x + q.inX, q.y + q.inY];
    for (let k = 0; k < SAMPLES; k++) {
      const t = k / SAMPLES;
      const u = 1 - t;
      const [a, b, c, d] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      out.push({
        x: a * p.x + b * x1 + c * x2 + d * q.x,
        y: a * p.y + b * y1 + c * y2 + d * q.y,
      });
    }
  });
  return out;
}

/** The farthest any point of `from` is from the nearest point of `to`. */
function reach(from: readonly Vec2[], to: readonly Vec2[]): number {
  let worst = 0;
  for (const p of from) {
    let near = Infinity;
    for (const q of to) near = Math.min(near, (p.x - q.x) ** 2 + (p.y - q.y) ** 2);
    worst = Math.max(worst, near);
  }
  return Math.sqrt(worst);
}

/** Keys at `a` and `b` give `at` the points between theirs, by time. */
function between(a: PathFrame, b: PathFrame, at: number): PathPoint[] {
  const t = (at - a.at) / (b.at - a.at);
  const mix = (m: number, n: number) => m + (n - m) * t;
  return a.points.map((p, i) => {
    const q = b.points[i]!;
    return {
      x: mix(p.x, q.x),
      y: mix(p.y, q.y),
      inX: mix(p.inX, q.inX),
      inY: mix(p.inY, q.inY),
      outX: mix(p.outX, q.outX),
      outY: mix(p.outY, q.outY),
    };
  });
}

/**
 * How far the shape that keys at `a` and `b` give at the time of `frame` is from `frame`'s own
 * outline, in px: the larger of how far each is from the other. Points that slide along the same
 * edge don't count, only the shape does.
 */
function drift(a: PathFrame, b: PathFrame, frame: PathFrame): number {
  const keyed = sample(between(a, b, frame.at));
  const own = sample(frame.points);
  return Math.max(reach(keyed, own), reach(own, keyed));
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
    // shortcut: a key at least every 60 frames keeps thinning linear, upgrade when long static shots need fewer keys
    const fits =
      end - anchor <= MAX_GAP &&
      frames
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
