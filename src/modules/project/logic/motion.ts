/** What several key tracks that move together have in common. */
import { deepEqual } from "@/core";
import type { KeyLoop, KeyTrack, SharedMotion } from "../project.types";

/** A track without its values. A curve that plays as linear, or isn't played (the last), is none. */
const motionOf = ({ keys, before, after, wrap, bounded }: KeyTrack) => ({
  before,
  after,
  wrap,
  bounded,
  keys: keys.map(({ t, ease }, i) => ({
    t,
    ease: i < keys.length - 1 && ease?.kind !== "linear" ? ease : undefined,
  })),
});

/**
 * The key times, curves and repeats of tracks that share them all, so any fixed mix of their values
 * is exact at every moment on a `mix` track with these. Undefined when the tracks differ, or have a
 * `value` curve, which only a number track plays. `offset` adds up on numbers only: that side
 * comes without its repeat.
 */
export function sharedMotion(tracks: readonly KeyTrack[]): SharedMotion | undefined {
  const [first, ...rest] = tracks.map(motionOf);
  if (!first || rest.some((motion) => !deepEqual(motion, first))) return undefined;
  if (first.keys.some(({ ease }) => ease?.kind === "value")) return undefined;
  const repeats = (loop: KeyLoop | undefined) => loop !== undefined && loop !== "offset";
  return {
    ...(repeats(first.before) && { before: first.before }),
    ...(repeats(first.after) && { after: first.after }),
    keys: first.keys.map(({ t, ease }) => ({ t, ...(ease && { ease }) })),
  };
}
