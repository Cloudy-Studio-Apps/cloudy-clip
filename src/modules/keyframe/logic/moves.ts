import type { Micros } from "@/core";
import type { FoundKey, MovedKey } from "../keyframe.types";
import { ownerEnd } from "./range";

/** What limits a key that is moved. */
export const movedKey = ({ owner, key }: Pick<FoundKey, "owner" | "key">): MovedKey => ({
  time: owner.toTimeline(key.t),
  start: owner.start,
  end: ownerEnd(owner),
});

/**
 * Limits a move of keys, in timeline time. A key that starts inside its owner stays inside; one
 * that starts outside doesn't limit the move.
 */
export function clampDelta(items: readonly MovedKey[], delta: Micros): Micros {
  let low = -Infinity;
  let high = Infinity;
  for (const { time, start, end } of items) {
    if (time < start || time > end) continue;
    low = Math.max(low, start - time);
    high = Math.min(high, end - time);
  }
  return Math.min(high, Math.max(low, delta));
}
