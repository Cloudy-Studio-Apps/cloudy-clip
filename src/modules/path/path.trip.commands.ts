import { z } from "zod";
import { clamp, CommandFailure, defineCommand } from "@/core";
import {
  animationRef,
  requireField,
  requireOwner,
  trackAt,
  type AnimationApi,
  type KeyEdit,
  type KeyOwner,
} from "@/modules/animation";
import {
  KEY_PATHS,
  keyNear,
  keyTolerance,
  lapAt,
  PATH_REPEATS,
  progressAt,
  projectConfig,
  projectRef,
  trackValue,
  withoutKeys,
  writeKey,
  type Clip,
  type ClipFollow,
  type KeyTrack,
  type PathRepeat,
  type ProjectState,
} from "@/modules/project";
import { followerOf, followersOf, newTrip, seat, spaced } from "./logic/followers";
import { ARRIVES, LEAVES, tripOf, withTrip } from "./logic/trip";
import { requirePath } from "./path.commands";
import { pathConfig } from "./path.config";
import { requireClip } from "./path.follow.commands";
import type { Follower } from "./path.types";

const PARTS_HELP = "The parts of a split clip are one trip: naming one changes them all.";

/** The follower a clip is part of, or `path.clip_not_found` or `path.not_following`. */
function requireFollower(state: ProjectState, clipId: string): Follower {
  const follower = followerOf(state, requireClip(state, clipId).id);
  if (follower) return follower;
  throw new CommandFailure("path.not_following", `Clip "${clipId}" follows no path.`);
}

/** The new keys of every part of a follower. A clip without a trip is given the usual one to change. */
function tripEdits(
  animation: AnimationApi,
  state: ProjectState,
  follower: Follower,
  change: (track: KeyTrack, owner: KeyOwner, clip: Clip) => KeyTrack,
): KeyEdit[] {
  return follower.clips.map((clip) => {
    const owner = requireOwner(animation, state, clip.id);
    const field = requireField(animation, owner, KEY_PATHS.progress);
    const own = trackAt(owner, field.path);
    const track =
      own && own.keys.length > 1
        ? own
        : newTrip(owner, field, follower, pathConfig.trip.first, clip.follow!.laps);
    return { ownerId: clip.id, tracks: { [field.path]: change(track, owner, clip) } };
  });
}

/** How a trip repeats after the change: once is always one lap, and anything else two or more. */
function repeated(
  follow: ClipFollow,
  repeat: PathRepeat = follow.repeat,
  laps?: number,
): Pick<ClipFollow, "repeat" | "laps"> {
  const { least, first } = pathConfig.laps;
  if (repeat !== "once")
    return { repeat, laps: laps ?? (follow.laps < least ? first : follow.laps) };
  if (laps === undefined) return { repeat, laps: 1 };
  throw new CommandFailure(
    "path.nothing",
    'A trip that goes once has no laps: give "repeat" "loop" or "pingpong" with them.',
  );
}

/** Sets how clips travel their path: how they leave and arrive, and how often they go. */
export const setTrip = defineCommand({
  id: "path.trip",
  label: "Change trip",
  description: `Sets how clips travel their path, in one step; give at least one of leave, arrive, repeat and laps. "leave" is "now" (at full speed) or "soft" (speeding up). "arrive" is "stop" (at full speed), "soft" (slowing down), "overshoot" (goes past the end and comes back) or "bounce". Between them the speed is even, or as marks (path_mark) ask. When the trip starts and ends doesn't change. "repeat" is "once", "loop" (from the start again) or "pingpong" (back and forth), and "laps" (${pathConfig.laps.least} to ${projectConfig.path.maxLaps}) how many fit in the trip: without it a trip keeps its laps, or starts with ${pathConfig.laps.first}. "once" is always one lap, so laps with it, or alone on a clip that goes once, fails with path.nothing: give the repeat too. Marks stay, and so does a curve made by hand (null in path_list) until its own side is given; a trip without marks is one curve, so giving one side replaces it whole. A clip without two Progress keys gets a trip over its whole length first. ${PARTS_HELP} Fails with path.nothing, path.clip_not_found and path.not_following, changing nothing.`,
  undoable: true,
  input: z.object({
    clipIds: z.array(z.string()).min(1),
    leave: z.enum(LEAVES.map(({ id }) => id)).optional(),
    arrive: z.enum(ARRIVES.map(({ id }) => id)).optional(),
    repeat: z.enum(PATH_REPEATS).optional(),
    laps: z.number().int().min(pathConfig.laps.least).max(projectConfig.path.maxLaps).optional(),
  }),
  async run(ctx, { clipIds, leave, arrive, repeat, laps }) {
    if (!leave && !arrive && !repeat && !laps) {
      throw new CommandFailure("path.nothing", "Nothing to change.");
    }
    const { store } = ctx.require(projectRef);
    const animation = ctx.require(animationRef);
    const state = store.getState();
    const follows = new Map<string, Pick<ClipFollow, "repeat" | "laps">>();
    const edits = clipIds
      .map((id) => requireFollower(state, id))
      .flatMap((follower) =>
        tripEdits(animation, state, follower, (track, _owner, clip) => {
          const follow = repeated(clip.follow!, repeat, laps);
          follows.set(clip.id, follow);
          const was = tripOf(track, clip.follow!.laps);
          const trip = { leave: leave ?? was.leave, arrive: arrive ?? was.arrive };
          return withTrip(track, trip, follow.laps);
        }),
      );
    ctx.mutate(store, (draft) => {
      for (const [id, follow] of follows) Object.assign(draft.clips[id]!.follow!, follow);
    });
    await animation.write(ctx, edits);
  },
});

/** Makes a clip be at a place of its path at a time. */
export const markPath = defineCommand({
  id: "path.mark",
  label: "Mark place on path",
  description: `Makes a clip be at "place" on its path (0 its start, 1 its end) at "at" (timeline microseconds, brought into the clip's trip), in the lap playing then. That is a mark, a key of follow.progress between the first and the last; on the frame of a key it changes that key, the first and the last included. The way the trip leaves and arrives stays, and what comes between is even. ${PARTS_HELP} Fails with path.clip_not_found and path.not_following. Returns { keyId }, the clip's key (for path_unmark).`,
  undoable: true,
  input: z.object({
    clipId: z.string(),
    at: z.number().int().min(0),
    place: z.number().min(0).max(1),
  }),
  async run(ctx, { clipId, at, place }) {
    const { store } = ctx.require(projectRef);
    const animation = ctx.require(animationRef);
    const state = store.getState();
    const follower = requireFollower(state, clipId);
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
      const value = progressAt(follow, lap, place);
      // Not `keyAt`: it brings the time into the owner, and another part's trip goes on outside it.
      const marked = writeKey(even, t, value, keyTolerance(owner.frame));
      if (clip.id === clipId) keyId = keyNear(marked, t, keyTolerance(owner.frame))!.id;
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
  description: `Removes marks of a clip's trip: keys of follow.progress between the first and the last, by id (path_mark returns it, and project_get_state shows the clip's keys). The way the trip leaves and arrives stays, and the speed between is even again. ${PARTS_HELP} Fails with path.clip_not_found, path.not_following and path.nothing when a key isn't a mark, changing nothing.`,
  undoable: true,
  input: z.object({ clipId: z.string(), keyIds: z.array(z.string()).min(1) }),
  async run(ctx, { clipId, keyIds }) {
    const { store } = ctx.require(projectRef);
    const animation = ctx.require(animationRef);
    const state = store.getState();
    const follower = requireFollower(state, clipId);
    const own = requireOwner(animation, state, clipId);
    const marks = trackAt(own, KEY_PATHS.progress)?.keys.slice(1, -1) ?? [];
    const times = keyIds.map((id) => {
      const mark = marks.find((key) => key.id === id);
      if (mark) return own.toTimeline(mark.t);
      throw new CommandFailure("path.nothing", `Key "${id}" is no mark of clip "${clipId}".`);
    });
    const edits = tripEdits(animation, state, follower, (track, owner, clip) => {
      const { laps } = clip.follow!;
      // By time: a mark added after the split has another id in each part.
      const gone = track.keys.slice(1, -1).filter(({ t }) => {
        const at = owner.toTimeline(t);
        return times.some((time) => Math.abs(time - at) <= keyTolerance(owner.frame));
      });
      const rest = withoutKeys(track, new Set(gone.map(({ id }) => id)))!;
      return withTrip(rest, tripOf(track, laps), laps);
    });
    await animation.write(ctx, edits);
  },
});

/** Spaces out the clips on a path: each leaves a delay after the one before. */
export const spacePath = defineCommand({
  id: "path.space",
  label: "Space clips on path",
  description: `Makes every clip on a path leave "delay" (microseconds, 0 to ${pathConfig.delay.most}; 0 is all together) after the one that leaves before it; the first stays. The path keeps the delay for the clips that join it later, and the project for its next path. A trip lasts as long as before and its marks keep their share of it; one that would end after its clip arrives earlier, and one that still has no room leaves as near to its time as its clip lets it. A split clip counts as one. Fails with path.not_found. Returns { short }, the clips that had no room to leave on time.`,
  undoable: true,
  input: z.object({
    pathId: z.string(),
    delay: z.number().int().min(0).max(pathConfig.delay.most),
  }),
  async run(ctx, { pathId, delay }) {
    const { store } = ctx.require(projectRef);
    const animation = ctx.require(animationRef);
    const state = store.getState();
    requirePath(state, pathId);
    const places = spaced(followersOf(state, pathId), delay);
    const edits = places.flatMap(({ follower, trip }) =>
      tripEdits(animation, state, follower, (track, owner) => seat(owner, track, trip)),
    );
    ctx.mutate(store, (draft) => {
      draft.paths![pathId]!.delay = delay;
      draft.pathDelay = delay;
    });
    await animation.write(ctx, edits);
    return {
      short: places.filter(({ short }) => short).map(({ follower }) => follower.clips[0]!.id),
    };
  },
});
