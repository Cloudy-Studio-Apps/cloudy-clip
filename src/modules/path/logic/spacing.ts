import { clamp, type Micros } from "@/core";
import {
  clipEnd,
  frameDuration,
  trackClips,
  type MotionPath,
  type PathId,
  type ProjectState,
} from "@/modules/project";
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

/** Whether a trip leaves earlier than a time, by more than half a frame. */
export const leftEarly = ({ leaves }: TripSpan, wanted: Micros, frame: Micros) =>
  leaves < wanted && !near(leaves, wanted, frame);

/** Whether a trip began before its clip: a cut or a freeze took its start. */
const beganBefore = (follower: Follower, frame: Micros) =>
  leftEarly(follower, follower.room.from, frame);

/** Whether a still clip of the same path, one without a trip, is right before or right after a follower. */
function besideStill(state: ProjectState, { clips }: Follower, side: "before" | "after"): boolean {
  const [first, last] = [clips[0]!, clips.at(-1)!];
  const pathId = first.follow?.pathId;
  if (!pathId) return false;
  return trackClips(state, state.tracks[first.trackId]!).some((clip) => {
    const touches =
      side === "before" ? clipEnd(clip) === first.start : clip.start === clipEnd(last);
    return touches && clip.follow?.pathId === pathId && tripSpan(clip) === null;
  });
}

/**
 * Whether a follower counts for the delay. One without a trip stands still, and the right half of a
 * freeze is the rest of a trip that the left half already counts for.
 */
export function travels(state: ProjectState, follower: Follower, frame: Micros): boolean {
  if (tripSpan(follower.clips[0]!) === null) return false;
  return !(beganBefore(follower, frame) && besideStill(state, follower, "before"));
}

/**
 * Whether a trip stays where it is, whatever the delay: its start was cut off, or it goes on
 * in a freeze behind it. Moving either would make the picture jump at the cut.
 */
function stays(state: ProjectState, follower: Follower, frame: Micros): boolean {
  const { arrives, room } = follower;
  const runsOn = arrives > room.to && !near(arrives, room.to, frame);
  return beganBefore(follower, frame) || (runsOn && besideStill(state, follower, "after"));
}

/** The followers of a path that count for its delay, in the order they leave. */
export function travelersOf(state: ProjectState, path: MotionPath): Follower[] {
  const frame = frameOf(state, path);
  return followersOf(state, path.id).filter((follower) => travels(state, follower, frame));
}

/**
 * Where a delay puts every follower of a path after the first, each counted from the one before. Only
 * those that travel count (`travels`), one that has to stay (`stays`) is left where it is, and one that
 * leaves early, for lack of room or because it stays, doesn't move the count on. A trip keeps its length,
 * but one that ends with its room and is shorter than the one before wanted to be was cut there by a
 * longer delay: it wants that length again.
 */
export function spaced(state: ProjectState, path: MotionPath, delay: Micros): SpacedFollower[] {
  const [first, ...others] = travelersOf(state, path);
  if (!first) return [];
  const frame = frameOf(state, path);
  let before = first.leaves;
  let length = first.arrives - first.leaves;
  return others.map((follower) => {
    const { leaves, arrives } = follower;
    const own = arrives - leaves;
    if (stays(state, follower, frame)) {
      const early = leftEarly(follower, before + delay, frame);
      if (!early) {
        before = leaves;
        length = own;
      }
      return { follower, trip: { leaves, arrives }, length, early, short: false };
    }
    const cut = near(arrives, follower.room.to, frame) && own < length;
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
 * leave of those the delay counts from. Undefined when none counts.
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
