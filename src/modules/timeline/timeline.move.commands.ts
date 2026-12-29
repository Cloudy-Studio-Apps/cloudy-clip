import { z } from "zod";
import { CommandFailure, defineCommand, type CommandContext } from "@/core";
import {
  compositionOf,
  partnersOf,
  projectRef,
  withPartners,
  type ProjectState,
} from "@/modules/project";
import {
  checkLayout,
  requireClip,
  requireSameComposition,
  requireTrack,
  time,
} from "./timeline.guards";
import { commitState, followMove, junctionKindOf, placeClips } from "./timeline.junctions";
import { editSoundOnly } from "./timeline.sound";
import type { ClipTrackMove, JunctionEdit } from "./timeline.types";

/**
 * Moves a clip in time and, optionally, to another track of the same kind. Linked clips move by
 * the same offset and stay on their own tracks. Junctions of the moved clips follow (kept, new
 * duration, or removed); the result lists the removed ones.
 */
export const moveClip = defineCommand({
  id: "timeline.moveClip",
  label: "Move clip",
  description:
    "Moves a clip to a new start time and optionally to another track of the same kind. Linked clips (a video's picture and sound) move by the same offset on their own tracks. A junction (transition) on the clip's cuts is kept when its clips still overlap by its duration, takes the new overlap as its duration when they overlap by another amount (fails with junction.invalid_duration outside the kind's limits), and is removed when they only touch or come apart (no shift back). Fails, changing nothing, if any clip would overlap another. Returns the clip plus removedJunctions (ids). With soundOnly, the clip must be on an audio track (else timeline.not_sound); if linked it is unlinked first and moves alone, leaving its picture where it is (one undo step); without it, linked clips move together.",
  undoable: true,
  input: z.object({
    clipId: z.string(),
    start: time,
    trackId: z.string().optional(),
    soundOnly: z.boolean().optional(),
  }),
  run: (ctx, { clipId, start, trackId, soundOnly }) =>
    editSoundOnly(ctx, [clipId], soundOnly, () => {
      const state = ctx.require(projectRef).store.getState();
      const clip = requireClip(state, clipId);
      const targetId = trackId ?? clip.trackId;
      const target = requireTrack(state, targetId);
      const source = requireTrack(state, clip.trackId);
      if (target.kind !== source.kind) {
        throw new CommandFailure(
          "timeline.kind_mismatch",
          `A ${source.kind} clip cannot move to the ${target.kind} track "${target.name}".`,
        );
      }
      requireSameComposition(target, compositionOf(state, source));
      const delta = start - clip.start;
      const moves = [clip, ...partnersOf(state, clipId)].map((c) => ({
        clipId: c.id,
        start: c.start + delta,
        trackId: c.id === clipId ? targetId : c.trackId,
      }));
      const { state: next, removed } = shiftClips(ctx, state, moves);
      return { ...next.clips[clipId]!, removedJunctions: removed };
    }),
});

/** Moves several clips, and their linked partners, by one offset. Each stays on its track. */
export const moveClips = defineCommand({
  id: "timeline.moveClips",
  label: "Move clips",
  description:
    "Moves several clips by the same offset in time, each on its own track, in one undo step. Linked clips (a video's picture and sound) come along. The moved clips are never in each other's way, and a junction (transition) between two of them stays as it is; one with a clip that stays behind follows the rules of timeline.moveClip. Fails, changing nothing, if any clip would overlap one that isn't moving (timeline.overlap, naming it), start before 0 (timeline.out_of_range) or leave a junction with a length its kind doesn't allow (junction.invalid_duration), or if the clips are in different compositions (timeline.other_composition). Returns moved (the ids of every clip moved) and removedJunctions (ids). With soundOnly, only the named clips on audio tracks move (timeline.not_sound if there are none); linked ones are unlinked first, leaving their pictures where they are.",
  undoable: true,
  input: z.object({
    clipIds: z.array(z.string()).min(1),
    delta: z.number().int().describe("Microseconds; negative moves the clips earlier"),
    soundOnly: z.boolean().optional(),
  }),
  run: (ctx, { clipIds, delta, soundOnly }) =>
    editSoundOnly(ctx, clipIds, soundOnly, (ids) => {
      const state = ctx.require(projectRef).store.getState();
      const composition = compositionOf(
        state,
        requireTrack(state, requireClip(state, ids[0]!).trackId),
      );
      for (const id of ids) {
        requireSameComposition(requireTrack(state, requireClip(state, id).trackId), composition);
      }
      const moved = withPartners(state, ids);
      const moves = moved.map((id) => {
        const { start, trackId } = requireClip(state, id);
        return { clipId: id, start: start + delta, trackId };
      });
      const { removed } = shiftClips(ctx, state, moves);
      return { moved, removedJunctions: removed };
    }),
});

/**
 * Writes the moves as one edit, junctions following (`followMove`), or fails with nothing written
 * when a clip would start before 0 or land on one that isn't moving.
 */
function shiftClips(
  ctx: CommandContext,
  state: ProjectState,
  moves: readonly ClipTrackMove[],
): JunctionEdit {
  if (moves.some((move) => move.start < 0)) {
    throw new CommandFailure(
      "timeline.out_of_range",
      "A clip would start before the beginning of the timeline",
    );
  }
  const movedIds = moves.map((move) => move.clipId);
  const edit = followMove(placeClips(state, moves), movedIds, junctionKindOf(ctx));
  checkLayout(edit.state, new Set(movedIds));
  commitState(ctx, state, edit.state);
  return edit;
}
