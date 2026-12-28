import { z } from "zod";
import { CommandFailure, defineCommand, type Micros } from "@/core";
import { animationRef, requireField, requireOwner, type KeyEdit } from "@/modules/animation";
import { previewRef } from "@/modules/preview";
import {
  clipTransform,
  KEY_PATHS,
  NO_FOLLOW,
  projectRef,
  type Clip,
  type ClipFollow,
  type ClipId,
  type MotionPath,
  type ProjectState,
} from "@/modules/project";
import { followerOf, newTrip, offPath, tripsOf } from "./logic/followers";
import { delayOf, fitTrip, frameOf, lastOf, leftEarly, travels } from "./logic/spacing";
import { choicesOf, tripOf } from "./logic/trip";
import { pathConfig } from "./path.config";
import type { Follower, Trip } from "./path.types";

/** That a split clip is one, for the descriptions. */
export const PARTS_HELP = "The parts of a split clip are one trip: naming one changes them all.";

/** The clip, or `path.clip_not_found`. */
export function requireClip(state: ProjectState, clipId: string): Clip {
  const clip = state.clips[clipId];
  if (!clip) throw new CommandFailure("path.clip_not_found", `No clip "${clipId}".`);
  return clip;
}

/** The clips as they join, in the order named: parts of a split clip named together are one. */
function joinersOf(state: ProjectState, clips: readonly Clip[]): Follower[] {
  const trips = tripsOf(state, clips);
  return [...new Set(clips.map((clip) => trips.find((trip) => trip.clips.includes(clip))!))];
}

/** What a clip joining a path takes from the one it goes behind. */
function leadOf(state: ProjectState, path: MotionPath) {
  const last = lastOf(state, path);
  if (!last) return undefined;
  const { follower, length } = last;
  const [clip] = follower.clips;
  const { repeat, laps, orient } = clip!.follow!;
  const { leaves } = follower;
  return { leaves, length, trip: choicesOf(clip!), follow: { repeat, laps, orient } };
}

/** Makes clips follow a path, each behind the last one on it. */
export const attachPath = defineCommand({
  id: "path.attach",
  label: "Follow path",
  description: `Makes picture clips follow a path of their own composition, in one step, joining in the order given. Their position (transform.x/y) becomes an offset from the path and is set to 0 (X/Y keys are kept, as offsets). On a path nobody follows, the first clip keeps its Progress keys (follow.progress), or without any gets a trip: a key 0 at its first frame and 1 (100 %, the end of the trip) at its last, leaving "${pathConfig.trip.first.leave}" and arriving "${pathConfig.trip.first.arrive}". Every other clip goes behind the last to leave: it leaves the path's delay after it and lasts as long (as long as that one would with room for it), with its way to leave and arrive, its laps and its orient, in place of any Progress keys it had (its marks aren't copied, and a side it has made by hand, null in path_list, gives the usual choice); a clip without room for that arrives earlier, or else leaves earlier, and is then not the one the next goes behind; nor is a still clip, or what follows a frozen frame. Change trips with path_retime, path_trip, path_mark and path_space, or the keyframe tools. A clip already on this path isn't touched; one on another path switches to this one. ${PARTS_HELP} Fails with path.clip_not_found, path.not_picture (not on a video track), path.not_found and path.other_composition. Returns { clipIds }, every clip that joined.`,
  undoable: true,
  input: z.object({ clipIds: z.array(z.string()).min(1), pathId: z.string() }),
  async run(ctx, { clipIds, pathId }) {
    const { store } = ctx.require(projectRef);
    const animation = ctx.require(animationRef);
    const state = store.getState();
    const path = state.paths?.[pathId];
    const clips = clipIds.map((id) => requireClip(state, id));
    for (const clip of clips) {
      const track = state.tracks[clip.trackId]!;
      if (track.kind !== "video") {
        throw new CommandFailure("path.not_picture", `Clip "${clip.id}" has no picture to move.`);
      }
      if (!path) throw new CommandFailure("path.not_found", `No path "${pathId}".`);
      if (track.compositionId !== path.compositionId) {
        throw new CommandFailure(
          "path.other_composition",
          `Clip "${clip.id}" is in another composition than path "${pathId}".`,
        );
      }
    }

    // There is one: every clip was checked against it.
    const line = path!;
    const frame = frameOf(state, line);
    let lead = leadOf(state, line);
    const follows = new Map<ClipId, ClipFollow>();
    const edits: KeyEdit[] = [];
    // A split clip moves whole: joining by one part alone would tear its trip apart.
    const parts = clips.flatMap((clip) => followerOf(state, clip.id)?.clips ?? [clip]);
    const joining = [...new Set(parts)].filter((clip) => clip.follow?.pathId !== pathId);
    for (const joiner of joinersOf(state, joining)) {
      const [first] = joiner.clips;
      const follow = { ...NO_FOLLOW, ...first!.follow, ...lead?.follow, pathId };
      const wanted = lead ? lead.leaves + delayOf(state, line) : joiner.leaves;
      const span = lead ? fitTrip(joiner, wanted, lead.length) : joiner;
      const kept = first!.animation?.[KEY_PATHS.progress];
      // Not `choicesOf`: a clip can have Progress keys before it follows anything.
      const trip: Trip = lead?.trip ?? (kept ? tripOf(kept, follow.laps) : pathConfig.trip.first);
      for (const clip of joiner.clips) {
        follows.set(clip.id, follow);
        if (!lead && clip.animation?.[KEY_PATHS.progress]) continue;
        const owner = requireOwner(animation, state, clip.id);
        const field = requireField(animation, owner, KEY_PATHS.progress);
        const track = newTrip(owner, field, span, trip, follow.laps);
        edits.push({ ownerId: clip.id, tracks: { [KEY_PATHS.progress]: track } });
      }
      // The next one goes behind it only if the delay counts from it, and lasts as long as it would have.
      const counts = lead
        ? !leftEarly(span, wanted, frame)
        : !kept || travels(state, joiner, frame);
      if (counts) {
        const length: Micros = lead?.length ?? span.arrives - span.leaves;
        lead = { leaves: span.leaves, length, trip, follow };
      }
    }
    if (follows.size === 0) return { clipIds: [] };
    ctx.mutate(store, (draft) => {
      for (const [id, follow] of follows) {
        const target = draft.clips[id]!;
        target.follow = follow;
        target.transform = { ...clipTransform(state.clips[id]!), x: 0, y: 0 };
      }
    });
    await animation.write(ctx, edits);
    return { clipIds: [...follows.keys()] };
  },
});

/** Makes clips stop following their path, staying where they are at `at`. */
export const detachPath = defineCommand({
  id: "path.detach",
  label: "Stop following path",
  description:
    'Makes clips stop following their path, in one step, the other parts of a split clip with them, as one: each stays where it was at "at" (timeline microseconds, default your playhead, brought into the clip). The path\'s position (and direction, with orient) there is added to its position and rotation and to every key of them, and its Progress keys go. Clips that follow no path are skipped. Fails with path.clip_not_found.',
  undoable: true,
  input: z.object({ clipIds: z.array(z.string()).min(1), at: z.number().int().min(0).optional() }),
  run(ctx, { clipIds, at }) {
    const { store } = ctx.require(projectRef);
    const state = store.getState();
    const followers = clipIds.flatMap((id) => followerOf(state, requireClip(state, id).id) ?? []);
    if (followers.length === 0) return;
    const when = at ?? ctx.require(previewRef).clockFor(ctx.actor).getTime();
    ctx.mutate(store, (draft) => {
      for (const follower of followers) {
        for (const clip of offPath(follower, state.paths, when)) draft.clips[clip.id] = clip;
      }
    });
  },
});
