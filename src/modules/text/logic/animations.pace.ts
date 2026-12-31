/** How the pieces of a text follow each other inside an animation. */
import type { Micros } from "@/core";
import type { MotionSpan } from "@/modules/project";
import type { TextLoopAnimation } from "../text.animation.types";

/** When the piece at `place` of `places` plays inside `span`; the last one ends with it. */
export function pieceSpan(
  span: MotionSpan,
  places: number,
  place: number,
  overlap: number,
): MotionSpan {
  const apart = 1 - overlap;
  const piece = (span.to - span.from) / (1 + (places - 1) * apart);
  const start = place * piece * apart;
  // Rounded before the span's own start is added, so a split, which moves it, changes nothing.
  return { from: span.from + Math.round(start), to: span.from + Math.round(start + piece) };
}

/** The share of its turn a loop's piece has done, or undefined while it rests. Before the clip's start too. */
export function loopShare(
  { duration, delay, overlap, rest = 0 }: TextLoopAnimation,
  places: number,
  place: number,
  t: Micros,
): number | undefined {
  const since = t - delay - Math.round((place * (1 - overlap) * duration) / places);
  const turn = duration + rest;
  const into = since - Math.floor(since / turn) * turn;
  return into < duration ? into / duration : undefined;
}
