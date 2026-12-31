/** What to play to see one animation of some clips once. */
import { joinRuns, motionConfig, type PartRun } from "@/modules/motion";
import type { Clip } from "@/modules/project";
import { animationSpans, playable, type TextWhen } from "@/modules/text";
import type { PlayedClip } from "../kinetic.types";

const { lead, after, loop: loopLength } = motionConfig.play;

/** The stretch of one clip that shows an animation it has, and where it rests, on the timeline. */
const RUNS: Record<TextWhen, (played: PlayedClip) => PartRun> = {
  start({ clip, span, last }) {
    const to = clip.start + Math.max(0, Math.min(span.to + after, last));
    return { from: clip.start + Math.max(0, span.from) - lead, to, rest: to };
  },
  end({ clip, span }) {
    const start = clip.start + Math.max(0, span.from);
    return {
      from: start - lead,
      to: clip.start + Math.min(span.to, clip.duration),
      rest: Math.max(clip.start, start - 1),
    };
  },
  loop({ clip, animation, last }) {
    const turn = animation.duration + ((animation.when === "loop" && animation.rest) || 0);
    const turns = Math.max(1, Math.floor(loopLength / turn));
    const to = clip.start + Math.max(0, Math.min(turns * turn, last));
    return { from: clip.start, to, rest: to };
  },
};

/** What to play for an animation of several clips; undefined when none of them plays it. */
export function animationRun(clips: readonly Clip[], animationId: string): PartRun | undefined {
  let leaving = false;
  const runs = clips.flatMap((clip) => {
    const list = playable(clip.props.animations);
    const animation = list.find(({ id }) => id === animationId);
    if (!animation) return [];
    const spans = animationSpans(list, clip.duration);
    const ends = list.filter(({ when }) => when === "end").map(({ id }) => spans.get(id)!.from);
    leaving ||= animation.when === "end";
    const last = Math.min(clip.duration, ...ends) - 1;
    return [RUNS[animation.when]({ clip, animation, span: spans.get(animationId)!, last })];
  });
  return joinRuns(runs, leaving);
}
