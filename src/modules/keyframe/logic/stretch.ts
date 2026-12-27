import type { KeyRef } from "@/modules/animation";
import type { KeySpan, OwnerOf } from "../keyframe.types";
import { findKey } from "./picking";

/** The earliest and latest time of the selected keys, in timeline time; undefined with none. */
export function selectionSpan(ownerOf: OwnerOf, selection: readonly KeyRef[]): KeySpan | undefined {
  let start = Infinity;
  let end = -Infinity;
  for (const ref of selection) {
    const found = findKey(ownerOf, ref);
    if (!found) continue;
    const time = found.owner.toTimeline(found.key.t);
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
