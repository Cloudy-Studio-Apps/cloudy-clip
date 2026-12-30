/** Clips one after another: the orders they start in, and the waits that makes. */
import { clamp, type Micros } from "@/core";
import {
  compositionOf,
  formatOf,
  frameDuration,
  type Clip,
  type ClipMotion,
  type MotionPart,
  type ProjectState,
} from "@/modules/project";
import type { StaggerOrder } from "../motion.types";
import { longestDelay, withPart } from "./sides";

/** Each order: the place of every clip, given in the order they start. Clips with the same place start together. */
export const ORDERS: Record<StaggerOrder, (clips: readonly Clip[]) => number[]> = {
  forward: (clips) => clips.map((_, i) => i),
  backward: (clips) => clips.map((_, i) => clips.length - 1 - i),
  middle: (clips) => clips.map((_, i) => Math.floor(Math.abs(i - (clips.length - 1) / 2))),
  // Ids are random, so their order is a shuffle that is always the same for the same clips.
  random(clips) {
    const ids = clips.map(({ id }) => id).sort();
    return clips.map(({ id }) => ids.indexOf(id));
  },
};

/** The clips by when they start, those that start together from the top track down. */
function inOrder(state: ProjectState, clips: readonly Clip[]): Clip[] {
  const rowOf = ({ trackId }: Clip) =>
    compositionOf(state, state.tracks[trackId]!).trackOrder.indexOf(trackId);
  return [...clips].sort((a, b) => a.start - b.start || rowOf(a) - rowOf(b));
}

/** The motion of clips that have a part with it `gap` one after another, in the order they start. */
export function staggered(
  state: ProjectState,
  having: readonly Clip[],
  part: MotionPart,
  gap: Micros,
  order: StaggerOrder,
): { clip: Clip; motion: ClipMotion }[] {
  const clips = inOrder(state, having);
  const places = ORDERS[order](clips);
  return clips.map((clip, i) => {
    const block = clip.motion![part]!;
    // Whole first: what fits is measured without what a split cut off on its side.
    const whole = { duration: clip.duration, motion: withPart(clip, part, block) };
    const longest = longestDelay(whole, part, frameDuration(formatOf(state, clip)));
    const delay = clamp(gap * places[i]!, 0, longest);
    return { clip, motion: withPart(clip, part, { ...block, delay })! };
  });
}

/** The time between one clip and the next, as their waits have it now. */
export function gapOf(having: readonly Clip[], part: MotionPart): Micros {
  const delays = [...new Set(having.map((clip) => clip.motion![part]!.delay))].sort(
    (a, b) => a - b,
  );
  return delays.length > 1 ? delays[1]! - delays[0]! : 0;
}

/** The order the clips wait in now: the one last used when it gives their waits, else another that does; that one too when none does. */
export function orderOf(
  state: ProjectState,
  having: readonly Clip[],
  part: MotionPart,
  last: StaggerOrder,
): StaggerOrder {
  const gap = gapOf(having, part);
  const gives = (order: StaggerOrder) =>
    staggered(state, having, part, gap, order).every(
      ({ clip, motion }) => motion[part]!.delay === clip.motion![part]!.delay,
    );
  const others = Object.keys(ORDERS) as StaggerOrder[];
  return [last, ...others].find(gives) ?? last;
}
