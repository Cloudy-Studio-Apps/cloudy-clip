import { clamp, createId, type Micros } from "@/core";
import { emptyTrack, type KeyField, type KeyOwner } from "@/modules/animation";
import {
  bakeFollow,
  clipEnd,
  formatOf,
  frameDuration,
  KEY_PATHS,
  keyTolerance,
  timeOfContent,
  type Clip,
  type ClipId,
  type KeyTrack,
  type MotionPath,
  type PathId,
  type ProjectState,
} from "@/modules/project";
import { pathConfig } from "../path.config";
import type { Follower, OutOfPlace, SpacedFollower, Trip, TripSpan } from "../path.types";
import { withTrip } from "./trip";

/** Whether two times are the same frame: half of one apart at most. */
const near = (a: Micros, b: Micros, frame: Micros) => Math.abs(a - b) <= keyTolerance(frame);

/** When a clip's trip leaves and arrives, which may be outside the clip. Null without two Progress keys. */
export function tripSpan(clip: Clip): TripSpan | null {
  const keys = clip.animation?.[KEY_PATHS.progress]?.keys ?? [];
  if (keys.length < 2) return null;
  return {
    leaves: timeOfContent(clip, keys[0]!.t),
    arrives: timeOfContent(clip, keys.at(-1)!.t),
  };
}

/** A clip as a follower by itself. Without two Progress keys it leaves on its first frame and arrives on its last. */
function alone(clip: Clip, frame: Micros): Follower {
  // At least 1 µs, so the two keys of a trip in a clip of one frame are apart.
  const room = { from: clip.start, to: Math.max(clipEnd(clip) - frame, clip.start + 1) };
  const trip = tripSpan(clip) ?? { leaves: room.from, arrives: room.to };
  return { clips: [clip], ...trip, room };
}

/**
 * The trips of these clips: those of one track and path that leave and arrive on the same frames are
 * parts of a split clip, one follower. In the order they leave, then by track from the top, then along it.
 */
export function tripsOf(state: ProjectState, clips: readonly Clip[]): Follower[] {
  const followers: Follower[] = [];
  for (const clip of [...clips].sort((a, b) => a.start - b.start)) {
    const frame = frameDuration(formatOf(state, clip));
    const one = alone(clip, frame);
    const i = followers.findIndex(
      ({ clips: [part], leaves, arrives }) =>
        part!.trackId === clip.trackId &&
        part!.follow?.pathId === clip.follow?.pathId &&
        near(leaves, one.leaves, frame) &&
        near(arrives, one.arrives, frame),
    );
    const whole = followers[i];
    if (!whole) followers.push(one);
    else {
      const room = { from: whole.room.from, to: one.room.to };
      followers[i] = { ...whole, clips: [...whole.clips, clip], room };
    }
  }
  const height = ({ clips: [part] }: Follower) => {
    const { compositionId } = state.tracks[part!.trackId]!;
    return state.compositions[compositionId]!.trackOrder.indexOf(part!.trackId);
  };
  return followers.sort(
    (a, b) => a.leaves - b.leaves || height(a) - height(b) || a.room.from - b.room.from,
  );
}

/** Who follows a path, in the order they leave. */
export function followersOf(state: ProjectState, pathId: PathId): Follower[] {
  const clips = Object.values(state.clips).filter((clip) => clip.follow?.pathId === pathId);
  return tripsOf(state, clips);
}

/** The follower a clip is, or is a part of; undefined when it follows no path. */
export function followerOf(state: ProjectState, clipId: ClipId): Follower | undefined {
  const pathId = state.clips[clipId]?.follow?.pathId;
  if (!pathId) return undefined;
  return followersOf(state, pathId).find(({ clips }) => clips.some(({ id }) => id === clipId));
}

/** How long after the one before each follower leaves: the path's delay, or what a new path gets. */
export function delayOf(state: ProjectState, path?: MotionPath): Micros {
  return path?.delay ?? state.pathDelay ?? pathConfig.delay.first;
}

/**
 * The trip leaving then and lasting that long, kept inside the follower's room: first it arrives
 * earlier, down to `bar.least`, and only then leaves earlier too.
 */
export function fitTrip({ room }: Follower, leaves: Micros, length: Micros): TripSpan {
  const least = Math.min(length, pathConfig.bar.least, room.to - room.from);
  const at = clamp(leaves, room.from, room.to - least);
  return { leaves: at, arrives: Math.min(at + length, room.to) };
}

/** One frame of a path's composition. */
const frameOf = (state: ProjectState, path: MotionPath): Micros =>
  frameDuration(state.compositions[path.compositionId]!.format);

/**
 * Where a delay puts every follower of a path after the first, each counted from the one before. A trip
 * keeps its length, but one that ends with its room and is shorter than the one before wanted to be was
 * cut there by a longer delay: it wants that length again.
 */
export function spaced(state: ProjectState, path: MotionPath, delay: Micros): SpacedFollower[] {
  const [first, ...others] = followersOf(state, path.id);
  if (!first) return [];
  const frame = frameOf(state, path);
  let before = first.leaves;
  let length = first.arrives - first.leaves;
  return others.map((follower) => {
    const own = follower.arrives - follower.leaves;
    const cut = near(follower.arrives, follower.room.to, frame) && own < length;
    if (!cut) length = own;
    const wanted = before + delay;
    const trip = fitTrip(follower, wanted, length);
    before = trip.leaves;
    return { follower, trip, short: !near(trip.leaves, wanted, frame) };
  });
}

/** The followers that don't leave when the path's delay says. */
export function outOfPlace(state: ProjectState, pathId: PathId): OutOfPlace[] {
  const path = state.paths?.[pathId];
  if (!path) return [];
  const frame = frameOf(state, path);
  return spaced(state, path, path.delay).flatMap(({ follower, trip, short }) => {
    const placed = near(follower.leaves, trip.leaves, frame);
    return placed && !short ? [] : [{ clipId: follower.clips[0]!.id, short: placed }];
  });
}

/**
 * A follower's parts off their path, left where it was at a timeline time (brought into it): all by the
 * shift of the part that is there, so the picture doesn't jump at a cut.
 */
export function offPath({ clips }: Follower, paths: ProjectState["paths"], at: Micros): Clip[] {
  const there = clips.filter(({ start }) => start <= at).at(-1) ?? clips[0]!;
  return clips.map((clip) => bakeFollow(clip, paths, at, there));
}

/** A trip of two keys for one clip, over a span of the timeline. A null choice is the usual one (`trip.first`). */
export function newTrip(
  owner: KeyOwner,
  field: KeyField,
  { leaves, arrives }: TripSpan,
  { leave, arrive }: Trip,
  laps: number,
): KeyTrack {
  const { first } = pathConfig.trip;
  const key = (time: Micros, value: number) => ({
    id: createId("key"),
    t: owner.toKeyTime(time),
    value,
  });
  const track = { ...emptyTrack(field), keys: [key(leaves, 0), key(arrives, 1)] };
  return withTrip(track, { leave: leave ?? first.leave, arrive: arrive ?? first.arrive }, laps);
}

/** One clip's keys spread over a trip: its marks keep their share of it, and its curves stay. */
export function seat(owner: KeyOwner, track: KeyTrack, { leaves, arrives }: TripSpan): KeyTrack {
  const times = track.keys.map(({ t }) => owner.toTimeline(t));
  const from = times[0]!;
  const length = times.at(-1)! - from;
  // Back and forth through a speed the times may round, so a trip already there isn't touched.
  if (from === leaves && from + length === arrives) return track;
  const share = (i: number) => (length > 0 ? (times[i]! - from) / length : i / (times.length - 1));
  const keys = track.keys.map((key, i) => ({
    ...key,
    t: owner.toKeyTime(Math.round(leaves + share(i) * (arrives - leaves))),
  }));
  return { ...track, keys };
}
