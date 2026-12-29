import type { KeyRef } from "@/modules/animation";
import { clamp } from "@/core";
import { keyframeConfig } from "../keyframe.config";
import type { KeySpan, MovedKey, OwnerOf } from "../keyframe.types";
import { findKeys } from "./picking";

/** The earliest and latest time of the selected keys, in timeline time; undefined with none. */
export function selectionSpan(ownerOf: OwnerOf, selection: readonly KeyRef[]): KeySpan | undefined {
  let start = Infinity;
  let end = -Infinity;
  for (const { owner, key } of findKeys(ownerOf, selection)) {
    const time = owner.toTimeline(key.t);
    start = Math.min(start, time);
    end = Math.max(end, time);
  }
  return end < start ? undefined : { start, end };
}

/**
 * The factor a stretch drag asks for: the grabbed end follows the pointer, the other end stays.
 * Zero when the pointer reaches the fixed end, since a factor of 0 isn't allowed.
 */
export function stretchFactor(anchor: number, grabbed: number, pointer: number): number {
  const span = grabbed - anchor;
  return span === 0 ? 1 : (pointer - anchor) / span;
}

/**
 * Limits a stretch from `anchor`: keys that start inside their owner stay inside, as in a drag
 * (`clampDelta`), and the factor never comes nearer to 0 than `stretch.least`.
 */
export function clampFactor(keys: readonly MovedKey[], anchor: number, factor: number): number {
  const { least } = keyframeConfig.stretch;
  let low = -Infinity;
  let high = Infinity;
  for (const { time, start, end } of keys) {
    const from = time - anchor;
    if (from === 0 || time < start || time > end) continue;
    const edges = [(start - anchor) / from, (end - anchor) / from];
    low = Math.max(low, Math.min(...edges));
    high = Math.min(high, Math.max(...edges));
  }
  const within = clamp(factor, low, high);
  if (Math.abs(within) >= least) return within;
  return within < 0 && low <= -least ? -least : least;
}
