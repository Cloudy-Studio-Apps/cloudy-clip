// A curve read along the timeline, in runs that start where it jumps: what every view of the graph
// samples by.
import type { Micros } from "@/core";
import { keyMoments } from "@/modules/project";
import type { CurveSource, Point } from "../keyframe.graph.types";
import { sampled } from "./sampling";

/**
 * The key times between two timeline times. There and back to the timeline can be off by a rounding, so it
 * is one wider on each side.
 */
const keyTimesOf = ({ owner }: CurveSource, from: Micros, to: Micros) =>
  [owner.toKeyTime(from - 1), owner.toKeyTime(to + 1)] as const;

/** The `keyMoments` of a curve between two timeline times. */
export const momentsIn = (curve: CurveSource, from: Micros, to: Micros): Micros[] =>
  keyMoments(curve.track, ...keyTimesOf(curve, from, to));

/**
 * A curve from `from` to `to` of the timeline, one point each `step` and cut at its jumps (`sampled`).
 * `reader` is given its moments there and the key times they lie between, and gives what is drawn at a key
 * time, asked in order. Just before a jump it is asked for one less than the jump's time.
 */
export function runsOf(
  curve: CurveSource,
  from: Micros,
  to: Micros,
  step: Micros,
  known: readonly Micros[] | undefined,
  reader: (
    moments: readonly Micros[],
    first: Micros,
    last: Micros,
  ) => (t: Micros, isEnd: boolean) => number | undefined,
): readonly (readonly Point[])[] {
  const { owner, track } = curve;
  const [first, last] = keyTimesOf(curve, from, to);
  const moments = known?.filter((t) => t >= first && t <= last) ?? keyMoments(track, first, last);
  // A jump is read at the keys' own times: there and back can be off by a rounding.
  const exact = new Map<Micros, Micros>();
  const cuts = moments.map((key) => {
    const time = owner.toTimeline(key);
    exact.set(time - 1, key - 1).set(time, key);
    return time;
  });
  const read = reader(moments, first, last);
  return sampled(from, to, step, cuts, (time) =>
    read(exact.get(time) ?? owner.toKeyTime(Math.round(time)), time === to),
  );
}
