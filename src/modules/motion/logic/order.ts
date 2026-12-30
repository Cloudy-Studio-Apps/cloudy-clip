/** The orders clips start in, one after another. */
import { compositionOf, type Clip, type ProjectState } from "@/modules/project";
import type { StaggerOrder } from "../motion.types";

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
export function inOrder(state: ProjectState, clips: readonly Clip[]): Clip[] {
  const rowOf = ({ trackId }: Clip) =>
    compositionOf(state, state.tracks[trackId]!).trackOrder.indexOf(trackId);
  return [...clips].sort((a, b) => a.start - b.start || rowOf(a) - rowOf(b));
}
