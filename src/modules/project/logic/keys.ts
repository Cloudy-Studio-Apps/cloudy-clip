import { clamp, createId, deepEqual } from "@/core";
import type { Micros } from "@/core";
import type { KeyEase, KeyReach, KeyTrack, KeyValue, Keyframe, SpanPoint } from "../project.types";
import { trackValue } from "./animate";
import { kindOf, splitEase } from "./ease";
import { segmentHandles } from "./handles";
import { reshape, segmentsOf } from "./reshape";
import { projectConfig } from "../project.config";

/** A written span runs straight between its points, whatever eased before it. */
const LINEAR: KeyEase = { kind: "linear" };

const withEase = (key: Keyframe, ease: KeyEase | undefined): Keyframe =>
  ease === undefined || ease === key.ease ? key : { ...key, ease };

/**
 * The track with new values on keys it has, by id: the one way to change them, alone or while they
 * move (`moveTrackKeys`). A tall curve next to one keeps its size (`reshape`).
 */
export function withValues(track: KeyTrack, values: ReadonlyMap<string, KeyValue>): KeyTrack {
  const keys = track.keys.map((key) => ({ ...key, value: values.get(key.id) ?? key.value }));
  return reshape({ ...track, keys }, segmentsOf(track));
}

/**
 * The track with `key` added at `i`, between two others: both sides take their part of the curve
 * cut there, and a value that isn't the one the track had reshapes them.
 */
function insertBetween(track: KeyTrack, i: number, key: Keyframe): KeyTrack {
  const left = track.keys[i - 1]!;
  const right = track.keys[i]!;
  const [from, to] = [left.value, right.value];
  const numbers = track.blend === "number" && typeof from === "number" && typeof to === "number";
  const u = (key.t - left.t) / (right.t - left.t);
  const [before, after] = splitEase(left.ease, u, numbers ? to - from : undefined);
  const there = trackValue(track, key.t);
  // Only whether there are handles matters here, not how tall they are.
  const handled = [before, after].every((half) => segmentHandles(half, 1) !== undefined);
  const smooth = handled && !key.ease && deepEqual(key.value, there);
  const added = withEase(smooth ? { ...key, smooth } : key, key.ease ?? after);
  const keys = [...track.keys];
  keys.splice(i - 1, 1, withEase(left, before), added);
  const was = [{ id: left.id, from, to: there }];
  if (!key.ease) was.push({ id: key.id, from: there, to });
  return reshape({ ...track, keys }, was);
}

/**
 * The track with `key` added before its first key or after its last, with that key's curve. Linear
 * when the value holds and the curve would move it all the same (`value`).
 */
function insertBeyond(track: KeyTrack, i: number, key: Keyframe): KeyTrack {
  const [first, second] = track.keys;
  const end = track.keys[i - 1] ?? first;
  if (!end) return { ...track, keys: [key] };
  const held = deepEqual(key.value, end.value);
  const moves = end.ease && kindOf(end.ease).movesBetweenEqualKeys;
  const ease = held && moves ? LINEAR : end.ease;
  const added = withEase(key, key.ease ?? ease);
  if (i > 0) return { ...track, keys: [...track.keys.slice(0, -1), withEase(end, ease), added] };
  const keys = [added, ...track.keys];
  if (held || key.ease || !second) return { ...track, keys };
  return reshape({ ...track, keys }, [{ id: key.id, from: end.value, to: second.value }]);
}

/** Whether a key at `t` is within a reach. */
export const inReach = (t: Micros, { from, to }: KeyReach) => t >= from && t <= to;

/** The key `writeKey` updates at `t`: the nearest one within `reach`, the first of two as near. */
export function keyNear(track: KeyTrack, t: Micros, reach: KeyReach): Keyframe | undefined {
  let nearest: Keyframe | undefined;
  for (const key of track.keys) {
    const gap = Math.abs(key.t - t);
    if (inReach(key.t, reach) && (!nearest || gap < Math.abs(nearest.t - t))) nearest = key;
  }
  return nearest;
}

/**
 * Writes a value at a time. A key within `reach` (only one right at `t` when left out) is updated in
 * place (it keeps its id, time and ease, and takes `ease` when one is given); otherwise a key is added.
 * Between two keys it cuts the curve there: the key on its left takes the first half and the new one the
 * second, or `ease` when given, so with the value the track had there the motion stays (`named`,
 * `spring` and `steps` can't be cut: both take them whole). It is `smooth` when nothing changed and both
 * halves have handles. Before the first key it takes that key's curve, and after the last that one's.
 */
export function writeKey(
  track: KeyTrack,
  t: Micros,
  value: KeyValue,
  reach: KeyReach = { from: t, to: t },
  ease?: KeyEase,
): KeyTrack {
  const nearest = keyNear(track, t, reach);
  if (nearest) {
    const { id } = nearest;
    const next = withValues(track, new Map([[id, value]]));
    return { ...next, keys: next.keys.map((key) => (key.id === id ? withEase(key, ease) : key)) };
  }
  const i = track.keys.filter((key) => key.t < t).length;
  const added = withEase({ id: createId("key"), t, value }, ease);
  const between = i > 0 && i < track.keys.length;
  return between ? insertBetween(track, i, added) : insertBeyond(track, i, added);
}

/**
 * The track with a key at `t` that leaves the motion as it was, or the track as it is when no key
 * can: past the ends of a track that repeats, or inside a curve that can't be cut.
 */
export function withKeyAt(track: KeyTrack, t: Micros): KeyTrack {
  const i = track.keys.findIndex((key) => key.t >= t);
  // A new end changes what both sides repeat.
  if (track.keys[i]?.t === t || (i <= 0 && (track.before || track.after))) return track;
  const ease = track.keys[i - 1]?.ease;
  if (ease && kindOf(ease).uncuttable) return track;
  return writeKey(track, t, trackValue(track, t));
}

/**
 * Sets the new time of each key in `moves` (by id), and its new value when `values` has one. A key
 * that was not moved and is within reach of where a moved key lands is removed, so the moved key
 * replaces it. `reachAt` is asked for each landing: where the speed changes, no two reach alike.
 * Tall curves between keys that are neighbors now keep their size.
 */
export function moveTrackKeys(
  track: KeyTrack,
  moves: ReadonlyMap<string, Micros>,
  reachAt: (t: Micros) => KeyReach,
  values?: ReadonlyMap<string, KeyValue>,
): KeyTrack {
  const landings = [...moves.entries()]
    .filter(([id]) => track.keys.some((key) => key.id === id))
    .map(([, t]) => reachAt(t));
  const replaced = (key: Keyframe) => landings.some((reach) => inReach(key.t, reach));
  const keys = track.keys
    .filter((key) => moves.has(key.id) || !replaced(key))
    .map((key) => {
      const t = moves.get(key.id);
      return t === undefined ? key : { ...key, t, value: values?.get(key.id) ?? key.value };
    })
    .sort((a, b) => a.t - b.t);
  return reshape({ ...track, keys }, segmentsOf(track));
}

/**
 * The track without the keys in `ids`, or undefined when none is left. A tall curve that now goes
 * on to a later key keeps its size.
 */
export function withoutKeys(track: KeyTrack, ids: ReadonlySet<string>): KeyTrack | undefined {
  const keys = track.keys.filter((key) => !ids.has(key.id));
  return keys.length > 0 ? reshape({ ...track, keys }, segmentsOf(track)) : undefined;
}

/** The tracks `drop` does not name, or undefined when none is left. */
export function withoutTracks(
  animation: Record<string, KeyTrack> | undefined,
  drop: (path: string, track: KeyTrack) => boolean,
): Record<string, KeyTrack> | undefined {
  if (!animation) return undefined;
  const kept = Object.entries(animation).filter(([path, track]) => !drop(path, track));
  return kept.length > 0 ? Object.fromEntries(kept) : undefined;
}

/**
 * `old` with its keys from `from` to `to` (both included, in the keys' own time) replaced by
 * `points`, each running straight to the next, while the track outside the span plays as before:
 * a key 1 µs (`keys.spanEdge`) before `from` (none before 0) and one after `to` hold the value `old` had
 * there (`fallback`, the static value, when it has no keys), the one after easing as `old` did
 * there, so the change is a step at the span's edges. No anchor where `old` already has a key, but
 * the one before runs straight into the span either way. With no points the span is cleared: a
 * straight line. On a track that repeats the rest does change: the laps are made of the keys.
 * Points on the same time: the later wins. Drawing strokes and fader passes write
 * this way, on a track's volume line and on a clip's keys alike.
 */
export function writeSpan(
  old: KeyTrack,
  from: Micros,
  to: Micros,
  points: readonly SpanPoint[],
  fallback: KeyValue,
): KeyTrack {
  const levelAt = (t: Micros) => (old.keys.length > 0 ? trackValue(old, t) : fallback);
  // Each edge is cut on `old` by itself, so neither moves what the other keeps.
  const anchored = (t: Micros) =>
    t < 0 || old.keys.some((key) => key.t === t) ? old : writeKey(old, t, levelAt(t));
  const head = anchored(from - projectConfig.keys.spanEdge).keys.filter((key) => key.t < from);
  const tail = anchored(to + projectConfig.keys.spanEdge).keys.filter((key) => key.t > to);
  // The step beside them breaks their handles' line, so the edges aren't smooth.
  const edge = ({ id, t, value }: Keyframe, ease = LINEAR): Keyframe => ({ id, t, value, ease });
  const before = head.pop();
  const after = tail.shift();
  const outside = [...head, ...(before ? [edge(before)] : [])];
  if (after) outside.push(edge(after, after.ease));
  let next: KeyTrack = { ...old, keys: [...outside, ...tail] };
  for (const point of [...points].sort((a, b) => a.t - b.t)) {
    next = writeKey(next, point.t, point.value, undefined, LINEAR);
  }
  return next;
}

/**
 * The number track with every value, and what its curves hold in the value's units, times `k`,
 * the values kept within `range`.
 */
export function scaleTrack(
  track: KeyTrack,
  k: number,
  range?: { min: number; max: number },
): KeyTrack {
  const { min, max } = range ?? { min: -Infinity, max: Infinity };
  const keys = track.keys.map((key) => {
    if (typeof key.value !== "number") return key;
    const ease = key.ease && (kindOf(key.ease).scale?.(key.ease, k) ?? key.ease);
    return withEase({ ...key, value: clamp(key.value * k, min, max) }, ease);
  });
  return { ...track, keys };
}

/** Whether the way to the next key is anything but a straight line. */
export function bends(key: Pick<Keyframe, "ease">): boolean {
  return key.ease !== undefined && key.ease.kind !== "linear";
}

/** Stores the tracks, or removes the field when there are none. The one place that deletes `animation`. */
export function setAnimation(
  holder: { animation?: Record<string, KeyTrack> },
  tracks: Record<string, KeyTrack> | undefined,
): void {
  if (tracks && Object.keys(tracks).length > 0) holder.animation = tracks;
  else delete holder.animation;
}
