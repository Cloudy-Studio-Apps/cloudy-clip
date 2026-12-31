/** What to play to see a part of some clips once. */
import type { Micros } from "@/core";
import {
  isJoined,
  motionSpans,
  type Clip,
  type MotionPart,
  type ProjectState,
} from "@/modules/project";
import { motionConfig } from "../motion.config";
import type { PartRun } from "../motion.types";

const { lead, after, loop } = motionConfig.play;

/** The stretch of one clip that shows a part it has, and where it rests, on the timeline. */
const RUNS: Record<MotionPart, (clip: Clip) => PartRun> = {
  in(clip) {
    const { in: span, out } = motionSpans(clip);
    const last = Math.min(out?.from ?? clip.duration, clip.duration) - 1;
    const to = clip.start + Math.max(0, Math.min(span!.to + after, last));
    return { from: clip.start - lead, to, rest: to };
  },
  out(clip) {
    const { from, to } = motionSpans(clip).out!;
    const start = clip.start + Math.max(0, from);
    return {
      from: start - lead,
      to: clip.start + Math.min(to, clip.duration),
      rest: Math.max(clip.start, start - 1),
    };
  },
  loop(clip) {
    const { in: enter, out } = motionSpans(clip);
    const { duration, delay, rest = 0, times = Infinity } = clip.motion!.loop!;
    const turn = duration + rest;
    const begins = Math.max(0, enter?.to ?? 0);
    // The first turn that isn't mixed with In, when it has one.
    const first = Math.min(Math.max(0, Math.ceil((begins - delay) / turn)), times - 1);
    const from = Math.max(0, delay + first * turn);
    const turns = Math.max(1, Math.min(Math.floor(loop / turn), times - first));
    const last = Math.min(out?.from ?? clip.duration, clip.duration) - 1;
    const to = clip.start + Math.max(from, Math.min(delay + (first + turns) * turn, last));
    return { from: clip.start + from, to, rest: to };
  },
};

/**
 * One stretch for what several clips play, from the first to the last; undefined for none. `leaving`
 * rests before the first starts to leave, not at the end.
 */
export function joinRuns(runs: readonly PartRun[], leaving: boolean): PartRun | undefined {
  if (runs.length === 0) return undefined;
  const least = (times: Micros[]) => Math.max(0, Math.min(...times));
  const to = Math.max(...runs.map((run) => run.to));
  return {
    from: least(runs.map(({ from }) => from)),
    to,
    rest: leaving ? least(runs.map(({ rest }) => rest)) : to,
  };
}

/** What to play for a part of several clips, from the first to the last; undefined when none of them shows it. */
export function partRun(
  state: ProjectState,
  clips: readonly Clip[],
  part: MotionPart,
): PartRun | undefined {
  const runs = clips
    .filter((clip) => clip.motion?.[part] && (part === "loop" || !isJoined(state, clip, part)))
    .map(RUNS[part]);
  return joinRuns(runs, part === "out");
}
