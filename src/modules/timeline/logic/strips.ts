import type { Clip, ProjectState, Track } from "@/modules/project";
import type { ClipStrip } from "../timeline.types";

/** The strips that apply to any clip of a track, in the order given. */
export function stripsOf(
  state: Pick<ProjectState, "clips">,
  track: Track,
  strips: readonly ClipStrip[],
): readonly ClipStrip[] {
  return strips.filter((strip) =>
    track.clipIds.some((id) => {
      const clip: Clip | undefined = state.clips[id];
      return clip !== undefined && strip.appliesTo(clip);
    }),
  );
}
