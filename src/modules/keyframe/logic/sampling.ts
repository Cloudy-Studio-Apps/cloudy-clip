// A curve sampled to be drawn, its jumps upright.
import type { Point } from "../keyframe.graph.types";

/**
 * The points of a curve from `from` to `to`, one each `step`, in runs to join: a new run starts at
 * each of `cuts` (in order), which gives the value just before it and the value at it, so a jump is
 * drawn upright at any zoom. Times are whole numbers of their unit, so just before a cut is one less.
 * Where `at` has no value there is no point.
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
  let end: number | undefined;
  for (const cut of cuts) {
    if (cut <= from || cut > to) continue;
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
