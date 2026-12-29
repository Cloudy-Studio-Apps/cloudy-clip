import { MICROS_PER_SECOND, type Micros } from "@/core";
import type { KeyOwner } from "@/modules/animation";
import { repeatTimes, type KeyTrack } from "@/modules/project";
import { keyframeConfig } from "../keyframe.config";
import type { Repeats } from "../keyframe.types";

/**
 * Where a track plays its keys again, inside its owner's span and `from..to`: the times before the
 * first key and after the last. A side whose repeats would be closer than `repeats.minGap` px gives
 * the stretch it covers as a line instead. An owner with no end repeats nothing.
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
  const side = (kind: KeyTrack["before"], begin: Micros, finish: Micros, after: boolean) => {
    const start = Math.max(begin, from);
    const end = Math.min(finish, to);
    if (!kind || start >= end) return;
    // On the keys' own time, a microsecond wider so rounding drops none at the ends.
    let low = owner.toKeyTime(start) - 1;
    let high = owner.toKeyTime(end) + 1;
    if (after) low = Math.max(low, last.t + 1);
    else high = Math.min(high, first.t - 1);
    const times: Micros[] = [];
    let previous: Micros | undefined;
    for (const t of repeatTimes(kind, keys, [], first.t, low, high)) {
      const time = owner.toTimeline(t);
      // Stops at the first pair too close, so a short lap over a long clip costs nothing.
      if (previous !== undefined && time - previous < least) {
        result.lines.push({ start, end });
        return;
      }
      previous = time;
      if (time >= start && time <= end) times.push(time);
    }
    for (const time of times) result.times.push(time);
  };
  side(track.before, owner.start, Math.min(owner.end, owner.toTimeline(first.t)), false);
  side(track.after, Math.max(owner.start, owner.toTimeline(last.t)), owner.end, true);
  return result;
}
