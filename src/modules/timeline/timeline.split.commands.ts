import { produce } from "immer";
import { z } from "zod";
import { CommandFailure, defineCommand, formatTimecode, type CommandContext } from "@/core";
import {
  type ClipId,
  type JunctionId,
  type ProjectState,
  compositionClips,
  clipName,
  formatOf,
  projectRef,
  withPartners,
} from "@/modules/project";
import { minClipDuration } from "./logic/placement";
import { checkLayout, requireClip, time } from "./timeline.guards";
import { commitState, junctionKindOf, junctionsOverlapping } from "./timeline.junctions";
import { editSoundOnly } from "./timeline.sound";
import { splitClips, splitPropsBy } from "./timeline.split";

/**
 * Splits clips in two at a time. A junction on a split clip's right edge moves to its right
 * half; a clip can't be split inside a junction's overlap.
 */
export const splitAt = defineCommand({
  id: "timeline.splitAt",
  label: "Split",
  description:
    "Splits clips in two at a timeline time. Pass clipIds to split only those (their linked clips are split too); otherwise every clip under that time in your open composition is split. Linked halves stay linked: left with left, right with right. A junction (transition) at a split clip's end moves to its right half. Splitting inside a junction's overlap fails with junction.split_in_overlap when clipIds are given; without clipIds those clips (and their partners) are left whole and the rest are split. Returns the ids of the new right-hand clips.",
  undoable: true,
  input: z.object({ at: time, clipIds: z.array(z.string()).optional() }),
  run(ctx, { at, clipIds }) {
    const state = ctx.require(projectRef).store.getState();
    const open = clipIds ? undefined : ctx.require(projectRef).view.requireOpen(ctx.actor);
    if (clipIds) clipIds.forEach((id) => requireClip(state, id));
    const blocking = junctionsOverlapping(state, at);
    const blocked = new Set(
      withPartners(
        state,
        blocking.flatMap((j) => [j.leftClipId, j.rightClipId]),
      ),
    );
    const candidates = clipIds
      ? withPartners(state, clipIds).map((id) => requireClip(state, id))
      : compositionClips(state, open!.id).filter((clip) => !blocked.has(clip.id));
    const targets = candidates.filter((clip) => {
      const min = minClipDuration(formatOf(state, clip));
      return at - clip.start >= min && clip.start + clip.duration - at >= min;
    });
    const inOverlap = targets.find((clip) => blocked.has(clip.id));
    if (inOverlap) {
      throw new CommandFailure(
        "junction.split_in_overlap",
        `Can't split ${clipName(state, inOverlap)} at ${formatTimecode(at)}: that is inside a transition. Split before or after it, or remove it first: click its cross on the timeline and press Delete.`,
        { clipId: inOverlap.id },
      );
    }
    if (targets.length === 0) {
      throw new CommandFailure(
        "timeline.nothing_to_split",
        `No clip can be split at ${formatTimecode(at)}`,
      );
    }

    const { next, created } = splitClips(
      state,
      at,
      targets,
      junctionKindOf(ctx),
      splitPropsBy(ctx, state),
    );
    checkLayout(next, new Set([...targets.map((t) => t.id), ...created]));
    commitState(ctx, state, next);
    return { created };
  },
});

/** Deletes clips and their linked clips, and the junctions on their cuts (nothing shifts). */
export const deleteClips = defineCommand({
  id: "timeline.deleteClips",
  label: "Delete",
  description:
    "Deletes clips from the timeline (the media stays in the library). Linked clips (a video's picture and sound) are deleted together. Junctions (transitions) on their cuts are removed; the other clips stay where they are. Returns { deleted, removedJunctions }. With soundOnly, only the clips on audio tracks are deleted (picture clips named with them are left alone, and naming none fails with timeline.not_sound): linked ones are unlinked first and deleted alone, so their pictures stay (one undo step).",
  undoable: true,
  input: z.object({ clipIds: z.array(z.string()).min(1), soundOnly: z.boolean().optional() }),
  run: (ctx, { clipIds, soundOnly }) =>
    editSoundOnly(ctx, clipIds, soundOnly, (ids) => {
      const state = ctx.require(projectRef).store.getState();
      ids.forEach((id) => requireClip(state, id));
      return removeClips(ctx, state, withPartners(state, ids));
    }),
});

/** `state` without the clips and the junctions on their cuts; nothing shifts. */
export function withoutClips(
  state: ProjectState,
  ids: readonly ClipId[],
): { next: ProjectState; removedJunctions: JunctionId[] } {
  const doomed = new Set(ids);
  const removedJunctions = Object.values(state.junctions)
    .filter((j) => doomed.has(j.leftClipId) || doomed.has(j.rightClipId))
    .map((j) => j.id);
  const next = produce(state, (draft) => {
    for (const id of ids) {
      const clip = draft.clips[id];
      if (!clip) continue;
      const track = draft.tracks[clip.trackId];
      if (track) track.clipIds = track.clipIds.filter((c) => !doomed.has(c));
      delete draft.clips[id];
    }
    for (const id of removedJunctions) delete draft.junctions[id];
  });
  return { next, removedJunctions };
}

/** Removes clips (with their partners already in `ids`) and their junctions, as one step. */
export function removeClips(ctx: CommandContext, state: ProjectState, ids: readonly ClipId[]) {
  const { next, removedJunctions } = withoutClips(state, ids);
  commitState(ctx, state, next);
  return { deleted: ids.length, removedJunctions };
}
