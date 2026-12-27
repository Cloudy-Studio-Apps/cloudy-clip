import { MICROS_PER_SECOND, type Micros } from "@/core";
import type { KeyOwner } from "@/modules/animation";
import type { KeyTrack } from "@/modules/project";
import type { WindowKey } from "../keyframe.types";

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
 * The keys of a track whose timeline time falls in `from..to`, with that time. `inside` is false
 * for a key outside the owner's own span, which still shapes the curve.
 */
export function keysInWindow(
  track: KeyTrack,
  owner: KeyOwner,
  from: Micros,
  to: Micros,
): WindowKey[] {
  return track.keys.flatMap((key) => {
    const time = owner.toTimeline(key.t);
    if (time < from || time > to) return [];
    return [{ key, time, inside: time >= owner.start && time <= owner.end }];
  });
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
export function summaryTimes(keys: readonly { time: Micros }[]): Micros[] {
  return [...new Set(keys.map((k) => k.time))].sort((a, b) => a - b);
}
