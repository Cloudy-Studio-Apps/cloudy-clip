import { z } from "zod";
import { clamp, CommandFailure, defineCommand, type CommandContext } from "@/core";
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
  PATH_REPEATS,
  projectConfig,
  projectRef,
  type Clip,
  type ClipFollow,
  type KeyTrack,
  type PathRepeat,
  type ProjectState,
} from "@/modules/project";
import { followerOf, newTrip, seat } from "./logic/followers";
import { spaced } from "./logic/spacing";
import { ARRIVES, LEAVES, tripOf, withTrip } from "./logic/trip";
import { requirePath } from "./path.commands";
import { pathConfig } from "./path.config";
import { PARTS_HELP, requireClip } from "./path.follow.commands";
import type { Follower } from "./path.types";

/** The follower a clip is part of, or `path.clip_not_found` or `path.not_following`. */
export function requireFollower(state: ProjectState, clipId: string): Follower {
  const follower = followerOf(state, requireClip(state, clipId).id);
  if (follower) return follower;
  throw new CommandFailure("path.not_following", `Clip "${clipId}" follows no path.`);
}

/** The new keys of every part of a follower. A clip without a trip is given the usual one to change. */
export function tripEdits(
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

/**
 * Writes trips, their clips' laps already stored. The curves of a choice are `given`, so a smooth mark
 * beside one never turns it: it would read back as made by hand.
 */
export async function writeTrips(ctx: CommandContext, edits: readonly KeyEdit[]): Promise<void> {
  const { clips } = ctx.require(projectRef).store.getState();
  const given = edits.flatMap(({ ownerId, tracks }) => {
    const track = tracks[KEY_PATHS.progress]!;
    const { leave, arrive } = tripOf(track, clips[ownerId]!.follow!.laps);
    const held = [leave && track.keys[0], arrive && track.keys.at(-2)];
    return held.flatMap((key) => (key ? [key.id] : []));
  });
  await ctx.require(animationRef).write(ctx, edits, { given: new Set(given) });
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
    await writeTrips(ctx, edits);
  },
});

/** Sets when a clip's trip starts and ends. */
export const retimePath = defineCommand({
  id: "path.retime",
  label: "Move trip",
  description: `Sets when a clip's trip starts ("leaves") and ends ("arrives"), in timeline microseconds, both brought into the clip: from its first frame to its last. Its marks (path_mark) keep their share of the trip, and its choices and laps stay. ${PARTS_HELP} The room is then from the first frame of the first part to the last frame of the last. Other clips on the path don't move, whatever its delay. Fails with path.clip_not_found, path.not_following and path.too_short when less than one frame is left between the two, changing nothing.`,
  undoable: true,
  input: z.object({
    clipId: z.string(),
    leaves: z.number().int().min(0),
    arrives: z.number().int().min(0),
  }),
  async run(ctx, { clipId, leaves, arrives }) {
    const { store } = ctx.require(projectRef);
    const animation = ctx.require(animationRef);
    const state = store.getState();
    const follower = requireFollower(state, clipId);
    const { from, to } = follower.room;
    const trip = { leaves: clamp(leaves, from, to), arrives: clamp(arrives, from, to) };
    if (trip.arrives - trip.leaves < requireOwner(animation, state, clipId).frame) {
      throw new CommandFailure(
        "path.too_short",
        `A trip lasts one frame or more. Clip "${clipId}" has room for it from ${from} to ${to}.`,
      );
    }
    await writeTrips(
      ctx,
      tripEdits(animation, state, follower, (track, owner) => seat(owner, track, trip)),
    );
  },
});

/** Spaces out the clips on a path: each leaves a delay after the one before. */
export const spacePath = defineCommand({
  id: "path.space",
  label: "Space clips on path",
  description: `Makes every clip on a path leave "delay" (microseconds, 0 to ${pathConfig.delay.most}; 0 is all together) after the one that leaves before it; the first stays. Moving a trip that a cut or a freeze took a part of would make the picture jump, so one that began before its clip, or that goes on in a frozen frame right behind its clip, stays where it is, and the next one counts from it unless it leaves earlier than the delay asks. A clip without a trip (a frozen frame) and what follows the freeze aren't counted. One that has to leave early doesn't move the others. The path keeps the delay for the clips that join it later, and the project for its next path. A trip lasts as long as before and its marks keep their share of it; one that would end after its clip arrives earlier, and one that still has no room leaves as near to its time as its clip lets it. One that ends with its clip and is shorter than the trip before it counts as cut like that, and grows back to that length when the delay leaves room. A split clip counts as one. Fails with path.not_found. Returns { short }, the clips that had no room to leave on time.`,
  undoable: true,
  input: z.object({
    pathId: z.string(),
    delay: z.number().int().min(0).max(pathConfig.delay.most),
  }),
  async run(ctx, { pathId, delay }) {
    const { store } = ctx.require(projectRef);
    const animation = ctx.require(animationRef);
    const state = store.getState();
    const places = spaced(state, requirePath(state, pathId), delay);
    const edits = places.flatMap(({ follower, trip }) =>
      tripEdits(animation, state, follower, (track, owner) => seat(owner, track, trip)),
    );
    ctx.mutate(store, (draft) => {
      draft.paths![pathId]!.delay = delay;
      draft.pathDelay = delay;
    });
    await writeTrips(ctx, edits);
    return {
      short: places.filter(({ short }) => short).map(({ follower }) => follower.clips[0]!.id),
    };
  },
});
