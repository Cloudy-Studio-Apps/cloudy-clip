import { MICROS_PER_SECOND, type Micros } from "@/core";
import type { KeyOwner } from "@/modules/animation";
import type { KeyTrack } from "@/modules/project";
import type { WindowKey, WindowSpan } from "../keyframe.types";

/** Just past the owner's last microsecond, as `clipEnd` is for a clip. */
export function ownerEnd(owner: KeyOwner): Micros {
  return owner.end + 1;
}

/**
 * Where what is sampled or fitted of an owner stops: `ownerEnd`, or its last key for an owner with
 * no end (a volume line ends at `Number.MAX_SAFE_INTEGER`).
 */
export function spanEnd(owner: KeyOwner): Micros {
  if (owner.end < Number.MAX_SAFE_INTEGER) return ownerEnd(owner);
  return Object.values(owner.animation).reduce(
    (end, { keys }) => keys.reduce((last, k) => Math.max(last, owner.toTimeline(k.t)), end),
    owner.start,
  );
}

/**
 * The keys of a track whose timeline time falls in `from..to`, with that time and their index. `inside` is false
 * for a key outside the owner's own span, which still shapes the curve.
 */
export function keysInWindow(
  track: KeyTrack,
  owner: KeyOwner,
  from: Micros,
  to: Micros,
): WindowKey[] {
  return track.keys.flatMap((key, index) => {
    const time = owner.toTimeline(key.t);
    if (time < from || time > to) return [];
    return [{ key, index, time, inside: time >= owner.start && time <= owner.end }];
  });
}

/**
 * The segments of a track that overlap `from..to`, whether or not a key of theirs is in it, with
 * their ends cut to it: a line at high zoom is never wider than the window.
 */
export function spansInWindow(
  track: KeyTrack,
  owner: KeyOwner,
  from: Micros,
  to: Micros,
): WindowSpan[] {
  const { keys } = track;
  // Keys keep their order on the timeline, so both ends of the window are found by halving.
  const firstFrom = (time: Micros): number => {
    let low = 0;
    let high = keys.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (owner.toTimeline(keys[mid]!.t) < time) low = mid + 1;
      else high = mid;
    }
    return low;
  };
  const start = Math.max(0, firstFrom(from) - 1);
  const end = Math.min(keys.length - 1, firstFrom(to + 1));
  return Array.from({ length: Math.max(0, end - start) }, (_, i) => ({
    index: start + i,
    start: Math.max(from, owner.toTimeline(keys[start + i]!.t)),
    end: Math.min(to, owner.toTimeline(keys[start + i + 1]!.t)),
  }));
}

/** The span of the page the view is on and the one on each side (rule 26: pages as wide as the view). */
export function pagesSpan(
  scrollLeft: number,
  pageWidth: number,
  pxPerSecond: number,
): { from: Micros; to: Micros } {
  const page = Math.floor(scrollLeft / pageWidth);
  const at = (px: number): Micros => Math.round((px / pxPerSecond) * MICROS_PER_SECOND);
  return { from: Math.max(0, at((page - 1) * pageWidth)), to: at((page + 2) * pageWidth) };
}

/** The distinct times of an owner's keys in a window, in order: the summary row's diamonds. */
export function summaryTimes(
  keys: readonly Pick<WindowKey, "time" | "inside">[],
): Pick<WindowKey, "time" | "inside">[] {
  return [...new Map(keys.map((k) => [k.time, k])).values()].sort((a, b) => a.time - b.time);
}
