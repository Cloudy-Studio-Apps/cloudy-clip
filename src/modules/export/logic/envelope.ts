import { clamp, type Micros } from "@/core";
import { simplify, projectConfig } from "@/modules/project";
import type { EnvelopePoint } from "../export.types";

/** How far a dropped point may sit off the straight line drawn in its place. */
const TOLERANCE = 0.001;

/**
 * A value that changes over a stretch, as points to draw straight lines between. Sampled at each
 * time in `breaks` (timeline times, and 1 ms to each side, so a jump stays one wherever rounding, a
 * loop's turn or the way back puts it) and every 100 ms; points are dropped where the line drawn
 * without them passes within 0.001 of each. There is no cap, so no key is lost on a long stretch.
 * `at` counts from `from`; the first and last points are always kept.
 */
export function envelope(
  value: (time: Micros) => number,
  from: Micros,
  to: Micros,
  breaks: readonly Micros[] = [],
): EnvelopePoint[] {
  const { step, edge } = projectConfig.sound.levelSampling;
  const span = Math.max(0, to - from);
  const times = new Set<Micros>();
  for (let at = 0; at < span; at += step) times.add(at);
  times.add(span);
  for (const time of breaks) {
    for (const at of [time - edge, time, time + edge]) times.add(clamp(at - from, 0, span));
  }
  const samples = [...times].sort((a, b) => a - b).map((at) => ({ at, value: value(from + at) }));
  return simplify(samples, TOLERANCE);
}
