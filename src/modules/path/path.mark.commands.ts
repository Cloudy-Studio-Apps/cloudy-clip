import { z } from "zod";
import { clamp, CommandFailure, defineCommand, type Micros } from "@/core";
import { animationRef, reachAt, requireOwner, trackAt, type KeyOwner } from "@/modules/animation";
import {
  KEY_PATHS,
  keyNear,
  lapAt,
  progressAt,
  projectRef,
  trackValue,
  withoutKeys,
  writeKey,
} from "@/modules/project";
import { isAt, markTime, moveMark } from "./logic/marks";
import { tripOf, withTrip } from "./logic/trip";
import { PARTS_HELP } from "./path.follow.commands";
import { requireFollower, tripEdits } from "./path.trip.commands";

/** When marks of a clip are, by the ids of their keys in it, or `path.nothing`. */
function marksOf(owner: KeyOwner, keyIds: readonly string[]): Micros[] {
  const marks = trackAt(owner, KEY_PATHS.progress)?.keys.slice(1, -1) ?? [];
  return keyIds.map((id) => {
    const mark = marks.find((key) => key.id === id);
    if (mark) return owner.toTimeline(mark.t);
    throw new CommandFailure("path.nothing", `Key "${id}" is no mark of clip "${owner.id}".`);
  });
}

/** Makes a clip be at a place of its path at a time, with a new mark or one it has. */
export const markPath = defineCommand({
  id: "path.mark",
  label: "Mark place on path",
  description: `Makes a clip be at "place" on its path (0 its start, 1 its end) at "at" (timeline microseconds, brought into the clip's trip), in the lap playing then. That is a mark, a key of follow.progress between the first and the last; on the frame of a key it changes that key, the first and the last included. The way the trip leaves and arrives stays, and what comes between is even. With "keyId" it moves that mark to "at" instead, one frame from the keys beside it at the nearest and never out of the clip; it stays in its own lap, and at its own place when "place" is left out. ${PARTS_HELP} Fails with path.clip_not_found, path.not_following and path.nothing when "keyId" isn't a mark. Returns { keyId }, the clip's key (for path_unmark).`,
  undoable: true,
  input: z
    .object({
      clipId: z.string(),
      at: z.number().int().min(0),
      place: z.number().min(0).max(1).optional(),
      keyId: z.string().optional(),
    })
    .refine(({ place, keyId }) => place !== undefined || keyId !== undefined, {
      message: 'Give "place", or the "keyId" of the mark to move.',
    }),
  async run(ctx, { clipId, at, place, keyId: moved }) {
    const { store } = ctx.require(projectRef);
    const animation = ctx.require(animationRef);
    const state = store.getState();
    const follower = requireFollower(state, clipId);
    if (moved !== undefined) {
      const own = requireOwner(animation, state, clipId);
      const [from] = marksOf(own, [moved]);
      const to = markTime(own, trackAt(own, KEY_PATHS.progress)!, follower, moved, at);
      const moves = tripEdits(animation, state, follower, (track, owner, clip) => {
        const follow = clip.follow!;
        const valueOf = (value: number) => progressAt(follow, lapAt(follow, value), place!);
        const next = moveMark(owner, track, from!, to, place === undefined ? undefined : valueOf);
        return withTrip(next, tripOf(track, follow.laps), follow.laps);
      });
      await animation.write(ctx, moves);
      return { keyId: moved };
    }
    const when = clamp(at, follower.leaves, follower.arrives);
    let keyId = "";
    const edits = tripEdits(animation, state, follower, (track, owner, clip) => {
      const follow = clip.follow!;
      const t = owner.toKeyTime(when);
      const lap = lapAt(follow, Number(trackValue(track, t)));
      const trip = tripOf(track, follow.laps);
      // Straight first where a choice made the curve, so the mark cuts an even stretch and not that curve.
      const even = withTrip(
        track,
        { leave: trip.leave && "now", arrive: trip.arrive && "stop" },
        follow.laps,
      );
      const value = progressAt(follow, lap, place!);
      // Not `keyAt`: it brings the time into the owner, and another part's trip goes on outside it.
      const reach = reachAt(owner, t);
      const marked = writeKey(even, t, value, reach);
      if (clip.id === clipId) keyId = keyNear(marked, t, reach)!.id;
      return withTrip(marked, trip, follow.laps);
    });
    await animation.write(ctx, edits);
    return { keyId };
  },
});

/** Removes marks of a clip's trip. */
export const unmarkPath = defineCommand({
  id: "path.unmark",
  label: "Remove mark from path",
  description: `Removes marks of a clip's trip: keys of follow.progress between the first and the last, by id (path_mark returns it, and project_get_state shows the clip's keys). The way the trip leaves and arrives stays, and the speed between is even again. Without marks a trip is one curve, so when the last one goes and only one side was made by hand (null in path_list), that side becomes the usual one; with both by hand the curve of the first stretch stays. ${PARTS_HELP} Fails with path.clip_not_found, path.not_following and path.nothing when a key isn't a mark, changing nothing.`,
  undoable: true,
  input: z.object({ clipId: z.string(), keyIds: z.array(z.string()).min(1) }),
  async run(ctx, { clipId, keyIds }) {
    const { store } = ctx.require(projectRef);
    const animation = ctx.require(animationRef);
    const state = store.getState();
    const follower = requireFollower(state, clipId);
    const times = marksOf(requireOwner(animation, state, clipId), keyIds);
    const edits = tripEdits(animation, state, follower, (track, owner, clip) => {
      const { laps } = clip.follow!;
      const gone = track.keys
        .slice(1, -1)
        .filter((key) => times.some((time) => isAt(owner, key, time)));
      const rest = withoutKeys(track, new Set(gone.map(({ id }) => id)))!;
      return withTrip(rest, tripOf(track, laps), laps);
    });
    await animation.write(ctx, edits);
  },
});
