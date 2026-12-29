import { z } from "zod";
import { CommandFailure, createId, defineCommand } from "@/core";
import { produce } from "immer";
import {
  findLayoutConflict,
  orderedTracks,
  projectRef,
  requireComposition,
  type ProjectState,
  type TrackKind,
} from "@/modules/project";
import { nextTrackName } from "./logic/naming";
import { namePair, requireTrack } from "./timeline.guards";
import { timelineConfig } from "./timeline.config";

/** Where a new track may go: video stays above the first audio track, audio below the last video. */
function placeOf(
  state: ProjectState,
  compositionId: string,
  kind: TrackKind,
  index: number | undefined,
): number {
  const kinds = orderedTracks(state, compositionId).map((track) => track.kind);
  if (kind === "video") {
    const firstAudio = kinds.indexOf("audio");
    return Math.min(index ?? 0, firstAudio === -1 ? kinds.length : firstAudio);
  }
  return Math.max(index ?? kinds.length, kinds.lastIndexOf("video") + 1);
}

/** Adds an empty track at `index`; without one, video goes on top and audio at the bottom. Video always stays above audio. */
export const addTrack = defineCommand({
  id: "timeline.addTrack",
  label: "Add track",
  description:
    "Adds an empty track to your open composition, or to compositionId. Video tracks are added at the top (their picture is drawn above lower tracks) and audio tracks at the bottom, unless you pass index: its place in the track order, 0 being the top. Video tracks always stay above audio tracks, so an index past that line stops at it. Returns the new track id.",
  undoable: true,
  input: z.object({
    kind: z.enum(["video", "audio"]),
    index: z.number().int().min(0).optional(),
    name: z.string().min(1).max(timelineConfig.track.nameMax).optional(),
    compositionId: z.string().optional(),
  }),
  run(ctx, { kind, index, name, compositionId }) {
    const id = createId("track");
    const project = ctx.require(projectRef);
    const home = compositionId ?? project.view.requireOpen(ctx.actor).id;
    requireComposition(project.store.getState(), home);
    ctx.mutate(project.store, (draft) => {
      draft.tracks[id] = {
        id,
        compositionId: home,
        kind,
        name: name ?? nextTrackName(draft, home, kind),
        clipIds: [],
        muted: false,
        hidden: false,
      };
      const at = placeOf(project.store.getState(), home, kind, index);
      draft.compositions[home]!.trackOrder.splice(at, 0, id);
    });
    return { trackId: id };
  },
});

/** Removes a track and every clip on it, and the junctions of those clips. */
export const removeTrack = defineCommand({
  id: "timeline.removeTrack",
  label: "Remove track",
  description:
    "Removes a track and all clips on it, and the junctions (transitions) of those clips. Fails with timeline.remove_joined when the clips' linked clips on other tracks would be left overlapping under a junction: remove the transitions on that track first. Returns { removedJunctions }.",
  undoable: true,
  input: z.object({ trackId: z.string() }),
  run(ctx, { trackId }) {
    const state = ctx.require(projectRef).store.getState();
    const track = requireTrack(state, trackId);
    const doomed = new Set(track.clipIds);
    const removedJunctions = Object.values(state.junctions)
      .filter((j) => doomed.has(j.leftClipId) || doomed.has(j.rightClipId))
      .map((j) => j.id);
    const apply = (draft: ProjectState) => {
      for (const id of doomed) delete draft.clips[id];
      for (const id of removedJunctions) delete draft.junctions[id];
      delete draft.tracks[trackId];
      const composition = draft.compositions[track.compositionId]!;
      composition.trackOrder = composition.trackOrder.filter((id) => id !== trackId);
    };
    const conflict = findLayoutConflict(produce(state, apply));
    if (conflict) {
      const { names, details } = namePair(state, conflict);
      throw new CommandFailure(
        "timeline.remove_joined",
        `Removing track "${track.name}" would leave ${names} overlapping, since their transition goes with it. Remove the transitions on that track first: click each cross and press Delete.`,
        details,
      );
    }
    ctx.mutate(ctx.require(projectRef).store, apply);
    return { removedJunctions };
  },
});

/** Mutes or unmutes an audio track. */
export const setTrackMuted = defineCommand({
  id: "timeline.setTrackMuted",
  label: "Mute track",
  description:
    "Mutes or unmutes every clip on an audio track. Video tracks have no sound (a video's sound is on an audio track), so muting one fails.",
  undoable: true,
  input: z.object({ trackId: z.string(), muted: z.boolean() }),
  run(ctx, { trackId, muted }) {
    const track = requireTrack(ctx.require(projectRef).store.getState(), trackId);
    if (track.kind !== "audio") {
      throw new CommandFailure(
        "timeline.kind_mismatch",
        "Video tracks have no sound; mute the audio track.",
      );
    }
    ctx.mutate(ctx.require(projectRef).store, (draft) => {
      draft.tracks[trackId]!.muted = muted;
    });
  },
});

/** Hides or shows a track's picture. */
export const setTrackHidden = defineCommand({
  id: "timeline.setTrackHidden",
  label: "Hide track",
  description:
    "Hides or shows the picture of a video track in the preview. Audio tracks have no picture, so hiding one fails with timeline.kind_mismatch (use timeline_set_track_muted).",
  undoable: true,
  input: z.object({ trackId: z.string(), hidden: z.boolean() }),
  run(ctx, { trackId, hidden }) {
    const track = requireTrack(ctx.require(projectRef).store.getState(), trackId);
    if (track.kind !== "video") {
      throw new CommandFailure(
        "timeline.kind_mismatch",
        "Audio tracks have no picture; mute the audio track instead.",
      );
    }
    ctx.mutate(ctx.require(projectRef).store, (draft) => {
      draft.tracks[trackId]!.hidden = hidden;
    });
  },
});
