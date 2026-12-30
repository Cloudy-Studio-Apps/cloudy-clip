/** A length dragged from one edge of a clip, and where the two handles that drag such lengths sit. */
import type { Micros } from "@/core";
import { timelineConfig } from "../timeline.config";
import type { DragEdge, HandleBoxes } from "../timeline.types";
import { pxToTime } from "./geometry";

/**
 * The length a drag of `dx` pixels leaves, from the one the drag began with: the start edge's
 * grows to the right, the end edge's to the left, within 0 and the clip's length.
 */
export function draggedLength(
  edge: DragEdge,
  current: Micros,
  dx: number,
  pxPerSecond: number,
  duration: Micros,
): Micros {
  const delta = pxToTime(edge === "in" ? dx : -dx, pxPerSecond);
  return Math.min(duration, Math.max(0, current + delta));
}

/**
 * Where the two length handles sit on a clip `width` pixels wide, in pixels from its left edge,
 * given the width of each length. Each handle ideally ends where its length does, inside the clip.
 * When they would meet or cross, they become an adjacent pair around the middle of their ideal
 * places, and the pair shifts as a whole to stay within the clip, so both can always be grabbed. On
 * a clip narrower than two handles, each gets half of it. `inset` is kept free at both edges, for
 * what else is grabbed there (the trim handles).
 */
export function handleBoxes(width: number, inPx: number, outPx: number, inset = 0): HandleBoxes {
  const size = timelineConfig.clip.lengthHandle;
  const inner = Math.max(0, width - 2 * inset);
  if (inner < 2 * size) {
    const half = inner / 2;
    return { in: { left: inset, size: half }, out: { left: inset + half, size: half } };
  }
  const room = inner - size;
  const a = Math.min(room, Math.max(0, inPx - inset));
  const b = Math.min(room, Math.max(0, width - outPx - size - inset));
  if (b - a >= size) return { in: { left: inset + a, size }, out: { left: inset + b, size } };
  const middle = (a + b + size) / 2;
  const shift =
    middle - size < 0 ? size - middle : middle + size > inner ? inner - middle - size : 0;
  return {
    in: { left: inset + middle - size + shift, size },
    out: { left: inset + middle + shift, size },
  };
}
