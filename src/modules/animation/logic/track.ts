import { clamp, type Micros } from "@/core";
import {
  firstEase,
  keyTolerance,
  writeKey,
  type Keyframe,
  type KeyEase,
  type KeyTrack,
  type KeyValue,
} from "@/modules/project";
import type { KeyField, KeyOwner } from "../animation.types";

/** The owner's track at a path, or undefined. Paths come from agents, so only its own members count. */
export function trackAt(owner: KeyOwner, path: string): KeyTrack | undefined {
  return Object.hasOwn(owner.animation, path) ? owner.animation[path] : undefined;
}

/** A timeline time brought to where the owner's keys may be. */
export function clampToOwner(owner: KeyOwner, time: Micros): Micros {
  return clamp(time, owner.start, owner.end);
}

/**
 * How close to a key at `t` another one is the same key, in the owner's key time: half a frame of the
 * timeline there. A slowed clip's keys are closer than its frames, and a fast one's farther apart.
 */
export function toleranceAt(owner: KeyOwner, t: Micros): Micros {
  return owner.toKeyTime(owner.toTimeline(t) + keyTolerance(owner.frame)) - t;
}

/** A track for the field, still without keys. */
export function emptyTrack(field: KeyField): KeyTrack {
  const { blend, shared, min, max, bounded, wrap } = field;
  return {
    blend,
    ...(shared && { shared }),
    ...(min !== undefined && { min }),
    ...(max !== undefined && { max }),
    ...(bounded && { bounded }),
    ...(wrap !== undefined && { wrap }),
    keys: [],
  };
}

/**
 * The field's track with a key at a timeline time (brought into the owner), and that key: the one on
 * that frame updated, or a new one that keeps the motion (`writeKey`). A track's first key takes
 * `ease`, or else the field's `firstEase`. Nothing is stored.
 */
export function keyAt(
  owner: KeyOwner,
  field: KeyField,
  time: Micros,
  value: KeyValue,
  ease?: KeyEase,
): { track: KeyTrack; key: Keyframe } {
  const t = owner.toKeyTime(clampToOwner(owner, time));
  const base = trackAt(owner, field.path) ?? emptyTrack(field);
  const curve = ease ?? firstEase(base, field.firstEase);
  const track = writeKey(base, t, value, toleranceAt(owner, t), curve);
  const key = track.keys.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a));
  return { track, key };
}
