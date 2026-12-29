import { MICROS_PER_SECOND, type Micros } from "@/core";
import type { KeyOwner } from "@/modules/animation";
import { repeatTimes, type KeyLoop, type KeyTrack } from "@/modules/project";
import { keyframeConfig } from "../keyframe.config";
import type { Repeats } from "../keyframe.types";

/**
 * Where a track plays its keys again, inside its owner's span and `from..to`: a line over each
 * repeated side, and the times of the keys on it, before the first key and after the last. A side
 * whose repeats are closer than `repeats.minGap` px anywhere in a lap gives only its line. An owner
 * with no end repeats nothing.
 */
export function repeatsInWindow(
  track: KeyTrack,
  owner: KeyOwner,
  from: Micros,
  to: Micros,
  pxPerSecond: number,
): Repeats {
  const result: Repeats = { times: [], lines: [] };
  const first = track.keys[0];
  const last = track.keys.at(-1);
  if (!first || !last || first.t === last.t || owner.end >= Number.MAX_SAFE_INTEGER) return result;
  if (!track.before && !track.after) return result;
  const keys = track.keys.map((key) => key.t - first.t);
  const least = (keyframeConfig.repeats.minGap / pxPerSecond) * MICROS_PER_SECOND;
  // shortcut: a speed ramp's average rate, so the answer doesn't depend on the window; measure each
  // lap if keys ever crowd in a fast stretch.
  const rate =
    (owner.end - owner.start) / (owner.toKeyTime(owner.end) - owner.toKeyTime(owner.start));
  const side = (kind: KeyTrack["before"], begin: Micros, finish: Micros, after: boolean) => {
    const start = Math.max(begin, from);
    const end = Math.min(finish, to);
    if (!kind || start >= end) return;
    result.lines.push({ start, end });
    if (smallestGap(kind, keys) * rate < least) return;
    // On the keys' own time, a microsecond wider so rounding drops none at the ends.
    let low = owner.toKeyTime(start) - 1;
    let high = owner.toKeyTime(end) + 1;
    if (after) low = Math.max(low, last.t + 1);
    else high = Math.min(high, first.t - 1);
    for (const t of repeatTimes(kind, keys, [], first.t, low, high)) {
      const time = owner.toTimeline(t);
      if (time >= start && time <= end) result.times.push(time);
    }
  };
  side(track.before, owner.start, Math.min(owner.end, owner.toTimeline(first.t)), false);
  side(track.after, Math.max(owner.start, owner.toTimeline(last.t)), owner.end, true);
  return result;
}

/** The least time between two repeated keys, on the keys' own time. `keys` are counted from the first. */
function smallestGap(kind: KeyLoop, keys: readonly Micros[]): Micros {
  let least = Infinity;
  let previous: Micros | undefined;
  // Two spans hold a whole ping-pong lap, or two loop laps with the seam between them.
  for (const t of repeatTimes(kind, keys, [], 0, 0, 2 * keys.at(-1)!)) {
    if (previous !== undefined) least = Math.min(least, t - previous);
    previous = t;
  }
  return least;
}
