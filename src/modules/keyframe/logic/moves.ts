import { clamp, type Micros } from "@/core";
import { clampToOwner, reachAt, type KeyOwner } from "@/modules/animation";
import {
  inReach,
  nearestFrame,
  projectConfig,
  stepFrames,
  type Keyframe,
  type KeyTrack,
} from "@/modules/project";
import type { FoundKey, MovedKey } from "../keyframe.types";
import { refId } from "./picking";
import { draggedNumber, limitSteps } from "./value";

/** What limits a key that is moved. */
export const movedKey = ({ owner, key }: Pick<FoundKey, "owner" | "key">): MovedKey => ({
  time: owner.toTimeline(key.t),
  start: owner.start,
  end: owner.end,
});

/**
 * Limits a move of keys, in timeline time. A key that starts inside its owner stays inside; one
 * that starts outside doesn't limit the move.
 */
export function clampDelta(items: readonly MovedKey[], delta: Micros): Micros {
  let low = -Infinity;
  let high = Infinity;
  for (const { time, start, end } of items) {
    if (time < start || time > end) continue;
    low = Math.max(low, start - time);
    high = Math.min(high, end - time);
  }
  return Math.min(high, Math.max(low, delta));
}

/**
 * Where a key goes when moved by `delta` of timeline time, in key time, as `keyframe.move` stores it: one
 * that starts inside its owner stops at the edge, one a trim left outside keeps its distance to the others.
 */
export function movedTime(owner: KeyOwner, t: Micros, delta: Micros): Micros {
  const time = owner.toTimeline(t);
  const inside = clampToOwner(owner, time) === time;
  return owner.toKeyTime(inside ? clampToOwner(owner, time + delta) : time + delta);
}

/**
 * The timeline time for a key added between two others: the whole frame nearest to `at` (the middle when
 * left out) that is a frame or more from both and inside the owner; undefined when none is.
 */
export function timeBetween(
  owner: KeyOwner,
  left: Keyframe,
  right: Keyframe,
  at?: Micros,
): Micros | undefined {
  const { start, end, frame, fps } = owner;
  const least = frame - projectConfig.frames.slack;
  const low = Math.max(start, owner.toTimeline(left.t) + least);
  const high = Math.min(end, owner.toTimeline(right.t) - least);
  const wanted = nearestFrame(clamp(at ?? (low + high) / 2, low, high), fps);
  // The nearest frame can be just past a limit that isn't on one.
  return [wanted, stepFrames(wanted, 1, fps), stepFrames(wanted, -1, fps)].find(
    (time) => time >= low && time <= high,
  );
}

/** The earliest of the keys on the timeline, the first of two at once; undefined with none. */
export function earliestKey(found: readonly FoundKey[]): FoundKey | undefined {
  const time = ({ owner, key }: FoundKey) => owner.toTimeline(key.t);
  return found.reduce<FoundKey | undefined>(
    (first, next) => (first && time(first) <= time(next) ? first : next),
    undefined,
  );
}

/** Whether moving these keys by `delta` would replace a key of their tracks that isn't one of them, or jump over it. */
export function hitsKeys(found: readonly FoundKey[], delta: Micros): boolean {
  const moving = new Set(found.map(({ key }) => key));
  const still = new Map<KeyTrack, Keyframe[]>();
  return found.some(({ owner, track, key }) => {
    const others = still.get(track) ?? track.keys.filter((other) => !moving.has(other));
    still.set(track, others);
    if (others.length === 0) return false;
    const to = movedTime(owner, key.t, delta);
    const reach = reachAt(owner, to);
    return others.some(({ t }) => inReach(t, reach) || (t > key.t ? t < to : t > to && t < key.t));
  });
}

/**
 * How far keys already nudged by `delta` are after so many frames more: the earliest goes to that
 * frame, the others as far, inside their owners. It stays as it was where one would meet a key that
 * isn't one of them.
 */
export function nudgedBy(found: readonly FoundKey[], delta: Micros, frames: number): Micros {
  const first = earliestKey(found);
  if (!first) return delta;
  // A key can be left before 0, where there are no frames to step by.
  const from = Math.max(0, movedKey(first).time + delta);
  const wanted = delta + stepFrames(from, frames, first.owner.fps) - from;
  const next = clampDelta(found.map(movedKey), wanted);
  return hitsKeys(found, next) ? delta : next;
}

/** The keys whose value is a number, each with its field: those a value nudge changes. */
function numberKeys(found: readonly FoundKey[]) {
  return found.flatMap(({ ref, owner, key }) => {
    const field = owner.fields.find(({ path }) => path === ref.path);
    return field?.blend === "number" ? [{ ref, value: key.value as number, field }] : [];
  });
}

/**
 * How many steps a held value nudge has counted: no further than where the last key with room stops, so
 * the way back begins there. Undefined with no number among the keys.
 */
export function heldSteps(found: readonly FoundKey[], steps: number): number | undefined {
  const way = Math.sign(steps);
  const each = numberKeys(found).map(
    // `limitSteps` counts none for a value off the step grid with less than a step left: that one is a step.
    ({ value, field }) =>
      limitSteps(value, steps, field) || (draggedNumber(value, way, field) === value ? 0 : way),
  );
  return each.length > 0 ? (steps < 0 ? Math.min : Math.max)(...each) : undefined;
}

/** The new values of the keys so many steps on, by `refId`; only of those that change. */
export function nudgedValues(
  found: readonly FoundKey[],
  steps: number,
): ReadonlyMap<string, number> {
  return new Map(
    numberKeys(found).flatMap(({ ref, value, field }) => {
      const next = draggedNumber(value, steps, field);
      return next === value ? [] : [[refId(ref), next] as const];
    }),
  );
}

/** Whether a copy of a key put `delta` away would land on the key itself, replacing it. */
export function landsOnItself(
  { owner, key }: Pick<FoundKey, "owner" | "key">,
  delta: Micros,
): boolean {
  return inReach(key.t, reachAt(owner, owner.toKeyTime(owner.toTimeline(key.t) + delta)));
}
