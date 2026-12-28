import { clamp, type Micros } from "@/core";
import {
  firstEase,
  keyNear,
  keyTolerance,
  writeKey,
  type Keyframe,
  type KeyEase,
  type KeyReach,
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
 * Where another key is the same key as one at `t`, in the owner's key time: half a frame of the timeline
 * to each side. Each side is measured by itself, since the speed may jump right at the key.
 */
export function reachAt(owner: KeyOwner, t: Micros): KeyReach {
  const at = owner.toTimeline(t);
  const half = keyTolerance(owner.frame);
  return { from: owner.toKeyTime(at - half), to: owner.toKeyTime(at + half) };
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
  const reach = reachAt(owner, t);
  const track = writeKey(base, t, value, reach, curve);
  return { track, key: keyNear(track, t, reach)! };
}
