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
export function trackAt(owner: Pick<KeyOwner, "animation">, path: string): KeyTrack | undefined {
  return Object.hasOwn(owner.animation, path) ? owner.animation[path] : undefined;
}

/** The keys of a track by id, made once: a track is never changed in place. */
const keysById = new WeakMap<KeyTrack, ReadonlyMap<string, Keyframe>>();

/** The track's key with this id. A command asks for thousands, so it doesn't look through them all each time. */
export function keyOf(track: KeyTrack, id: string): Keyframe | undefined {
  let byId = keysById.get(track);
  if (!byId) keysById.set(track, (byId = new Map(track.keys.map((key) => [key.id, key]))));
  return byId.get(id);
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
 * that frame updated, or a new one that keeps the motion (`writeKey`). Without a value a key that is there
 * keeps its own, which a curve that jumps at once doesn't show, and a new one takes what the field shows.
 * A track's first key takes `ease`, or else the field's `firstEase`. Nothing is stored.
 */
export function keyAt(
  owner: KeyOwner,
  field: KeyField,
  time: Micros,
  value: KeyValue | undefined,
  ease?: KeyEase,
): { track: KeyTrack; key: Keyframe } {
  const at = clampToOwner(owner, time);
  const t = owner.toKeyTime(at);
  const base = trackAt(owner, field.path) ?? emptyTrack(field);
  const curve = ease ?? firstEase(base, field.firstEase);
  const reach = reachAt(owner, t);
  const kept = value ?? keyNear(base, t, reach)?.value ?? owner.read(field, at);
  const track = writeKey(base, t, kept, reach, curve);
  return { track, key: keyNear(track, t, reach)! };
}
