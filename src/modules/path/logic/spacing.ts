import { clamp, type Micros } from "@/core";
import { frameDuration, type MotionPath, type PathId, type ProjectState } from "@/modules/project";
import { pathConfig } from "../path.config";
import type { Follower, OutOfPlace, SpacedFollower, TripSpan } from "../path.types";
import { followersOf, near, tripSpan } from "./followers";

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
export const frameOf = (state: ProjectState, path: MotionPath): Micros =>
  frameDuration(state.compositions[path.compositionId]!.format);

/**
 * Whether a delay places this follower. One without a trip stands still, and one whose trip began
 * before its clip is the rest of it after a freeze or a cut: moving either would make the picture jump.
 */
export function travels({ clips, leaves, room }: Follower, frame: Micros): boolean {
  const inside = leaves >= room.from || near(leaves, room.from, frame);
  return inside && tripSpan(clips[0]!) !== null;
}

/** The followers of a path that its delay places, in the order they leave. */
export function travelersOf(state: ProjectState, path: MotionPath): Follower[] {
  const frame = frameOf(state, path);
  return followersOf(state, path.id).filter((follower) => travels(follower, frame));
}

/** Whether a trip had to leave earlier than wanted, for lack of room. */
export const leftEarly = ({ leaves }: TripSpan, wanted: Micros, frame: Micros) =>
  leaves < wanted && !near(leaves, wanted, frame);

/**
 * Where a delay puts every follower of a path after the first, each counted from the one before. Only
 * those it places (`travels`) count, and one that had to leave early doesn't move the count on. A trip
 * keeps its length, but one that ends with its room and is shorter than the one before wanted to be was
 * cut there by a longer delay: it wants that length again.
 */
export function spaced(state: ProjectState, path: MotionPath, delay: Micros): SpacedFollower[] {
  const [first, ...others] = travelersOf(state, path);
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
    const early = leftEarly(trip, wanted, frame);
    if (!early) before = trip.leaves;
    return { follower, trip, length, early, short: !near(trip.leaves, wanted, frame) };
  });
}

/**
 * Who a clip joining a path goes behind, and how long that one would last with room for it: the last to
 * leave of those the delay counts from. Undefined when it places none.
 */
export function lastOf(
  state: ProjectState,
  path: MotionPath,
): Pick<SpacedFollower, "follower" | "length"> | undefined {
  const [first] = travelersOf(state, path);
  const last = spaced(state, path, path.delay)
    .filter(({ early }) => !early)
    .at(-1);
  return last ?? (first && { follower: first, length: first.arrives - first.leaves });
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
