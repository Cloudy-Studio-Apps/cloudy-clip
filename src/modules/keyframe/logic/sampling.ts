// A curve sampled to be drawn, its jumps upright.
import type { Point } from "../keyframe.graph.types";

/**
 * The points of a curve from `from` to `to`, one each `step`, in runs to join: a new run starts at
 * each of `cuts` (in order), which gives the value just before it and the value at it, so a jump is
 * drawn upright at any zoom. Times are whole numbers of their unit, so just before a cut is one less.
 * A cut nearer than a step to the last one kept is left out: a jump there shows no more detail, so it
 * is drawn over up to one step, and there are never more cuts than steps. Where `at` has no value
 * there is no point.
 */
export function sampled(
  from: number,
  to: number,
  step: number,
  cuts: readonly number[],
  at: (t: number) => number | undefined,
): readonly (readonly Point[])[] {
  let run: Point[] = [];
  const runs = [run];
  const take = (t: number) => {
    const v = at(t);
    if (v !== undefined) run.push({ t, v });
  };
  let t = from;
  let end = -Infinity;
  for (const cut of cuts) {
    if (cut <= from || cut > to || cut - end < step) continue;
    for (; t < cut - 1; t += step) take(t);
    take(cut - 1);
    runs.push((run = []));
    take(cut);
    while (t <= cut) t += step;
    end = cut;
  }
  for (; t < to; t += step) take(t);
  if (end !== to) take(to);
  return runs;
}
