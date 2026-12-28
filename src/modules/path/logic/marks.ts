import { clamp, type Micros } from "@/core";
import type { KeyOwner } from "@/modules/animation";
import { keyTolerance, withValues, type Keyframe, type KeyTrack } from "@/modules/project";
import type { Follower } from "../path.types";

/**
 * Whether a key is at a timeline time, half a frame apart at most. The parts of a split clip find a
 * mark so: one added after the split has another id in each.
 */
export function isAt(owner: KeyOwner, { t }: Keyframe, time: Micros): boolean {
  return Math.abs(owner.toTimeline(t) - time) <= keyTolerance(owner.frame);
}

/**
 * Where a mark asked to a time goes: a frame from its neighbors at least, inside the follower's room.
 * One that is nearer to them already, or outside, goes no further that way.
 */
export function markTime(
  owner: KeyOwner,
  { keys }: KeyTrack,
  { room }: Follower,
  keyId: string,
  wanted: Micros,
): Micros {
  const i = keys.findIndex(({ id }) => id === keyId);
  const [before, own, after] = keys.slice(i - 1, i + 2).map(({ t }) => owner.toTimeline(t));
  const from = Math.min(Math.max(before! + owner.frame, room.from), own!);
  return clamp(wanted, from, Math.max(Math.min(after! - owner.frame, room.to), own!));
}

/** The keys with the mark at a time moved to another, and to a new value when `valueOf` is given. */
export function moveMark(
  owner: KeyOwner,
  track: KeyTrack,
  from: Micros,
  to: Micros,
  valueOf?: (value: number) => number,
): KeyTrack {
  const mark = track.keys.slice(1, -1).find((key) => isAt(owner, key, from));
  if (!mark) return track;
  const t = owner.toKeyTime(to);
  const keys = track.keys.map((key) => (key === mark ? { ...key, t } : key));
  const moved = { ...track, keys };
  return valueOf ? withValues(moved, new Map([[mark.id, valueOf(Number(mark.value))]])) : moved;
}
