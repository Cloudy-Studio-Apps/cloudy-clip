import { isPlainObject, type Micros } from "@/core";
import type { Clip, KeyLoop, KeyTrack, KeyValue, Keyframe } from "../project.types";
import { BLENDS, inRange } from "./blend";
import { contentTime, clampToClip } from "./content";
import { kindOf } from "./ease";
import { LOOPS } from "./loops";

/** Where a time outside the keys falls once the track repeats on that side, and the laps it adds up. */
function folded(track: KeyTrack, first: Keyframe, last: Keyframe, t: Micros) {
  const loop = t < first.t ? track.before : t > last.t ? track.after : undefined;
  const span = last.t - first.t;
  if (!loop || span <= 0) return { at: t, laps: 0 };
  const { into, laps } = LOOPS[loop].fold(t - first.t, span);
  return { at: first.t + into, laps: loop === "offset" ? laps : 0 };
}

/**
 * The value of a track at a time on the clip's content. Before the first key and after the last
 * the nearest key's value holds, unless the track repeats there (`before`, `after`). Between two
 * keys it follows the left key's ease, as the track's `blend` says. Numbers stay in `min`..`max`,
 * by whole turns when the track has `wrap`.
 */
export function trackValue(track: KeyTrack, t: Micros): KeyValue {
  const keys = track.keys;
  const first = keys[0];
  const last = keys[keys.length - 1];
  if (!first || !last) throw new Error("A key track needs at least one key");
  const { at, laps } = folded(track, first, last, t);
  const end = at <= first.t ? first : at >= last.t ? last : undefined;
  if (end && laps === 0) return end.value;
  let value: KeyValue;
  if (end) value = end.value;
  else {
    let i = keys.length - 2;
    while (i > 0 && keys[i]!.t > at) i--;
    const a = keys[i]!;
    const b = keys[i + 1]!;
    value = BLENDS[track.blend].between(track, a, b, (at - a.t) / (b.t - a.t));
  }
  if (track.blend !== "number" || typeof value !== "number") return value;
  if (laps !== 0 && typeof first.value === "number" && typeof last.value === "number") {
    value += laps * (last.value - first.value);
  }
  return inRange(track, value);
}

/** Whether the value stays the same from key `i`, which must have a next key, to that one. */
export function isStill(track: KeyTrack, i: number): boolean {
  const { ease, value } = track.keys[i]!;
  if (ease?.kind === "hold") return true;
  // Plain JSON: an object with its members in another order counts as a change, the safe side.
  const equal = JSON.stringify(value) === JSON.stringify(track.keys[i + 1]!.value);
  return equal && !(ease && kindOf(ease).movesBetweenEqualKeys);
}

/** `root` with `value` at `path`, copying only what lies along it. */
function withPath(
  root: Record<string, unknown>,
  path: string[],
  value: unknown,
): Record<string, unknown> {
  const [head, ...rest] = path;
  if (head === undefined) return root;
  const child = root[head];
  return {
    ...root,
    [head]: rest.length === 0 ? value : withPath(isPlainObject(child) ? child : {}, rest, value),
  };
}

/**
 * The clip as it is at a timeline time: every keyed value written in place, shared ones under
 * their own key and the rest in `props`. The saved clip is untouched; one with nothing keyed comes
 * back as itself, and a track without keys is skipped. Shared values may come out partial
 * (`clipTransform` fills in the rest).
 */
export function animatedClip(clip: Clip, time: Micros): Clip {
  const entries = Object.entries(clip.animation ?? {});
  if (entries.length === 0) return clip;
  const t = contentTime(clip, time);
  let result: Record<string, unknown> = { ...clip };
  let props: Record<string, unknown> = clip.props;
  for (const [path, track] of entries) {
    // A track with no keys has no value; it's skipped rather than breaking the frame.
    if (track.keys.length === 0) continue;
    const value = trackValue(track, t);
    if (track.shared) result = withPath(result, path.split("."), value);
    else props = withPath(props, path.split("."), value);
  }
  return { ...result, props } as unknown as Clip;
}

/** The clip as it is at a timeline time brought into the clip. */
export function clipShownAt(clip: Clip, time: Micros): Clip {
  return animatedClip(clip, clampToClip(clip, time));
}

/** So rounding doesn't take a jump that falls on a whole microsecond to the next one (µs). */
const JUMP_SLACK = 1e-6;

/** The times of the jumps the curves make between keys, counted from the first key. */
function jumpOffsets(keys: readonly Keyframe[]): Micros[] {
  const origin = keys[0]!.t;
  return keys.flatMap(({ t, ease }, i) => {
    const next = keys[i + 1];
    const jumps = (next && ease && kindOf(ease).jumps?.(ease)) ?? [];
    // Rounded up: at that microsecond the value is already past the jump.
    return jumps.map((jump) => t - origin + Math.ceil(jump * (next!.t - t) - JUMP_SLACK));
  });
}

/**
 * The times in `from..to`, in order, where a track has a key or its curve jumps or turns a corner
 * (`steps`, `curve`), the repeats before the first key and after the last included: where its value
 * starts or stops changing, or jumps. Times are the keys' own: content time for a clip's keys,
 * timeline time for a track's volume line.
 */
export function keyMoments(track: KeyTrack, from: Micros, to: Micros): Micros[] {
  const first = track.keys[0];
  const last = track.keys[track.keys.length - 1];
  if (!first || !last) return [];
  const span = last.t - first.t;
  const keys = track.keys.map((key) => key.t - first.t);
  const jumps = jumpOffsets(track.keys);
  const own = [...keys, ...jumps].map((offset) => first.t + offset);
  const moments = new Set(own.filter((t) => t >= from && t <= to));
  const addRepeats = (loop: KeyLoop | undefined, start: Micros, end: Micros) => {
    if (!loop || span <= 0) return;
    const { period, offsets } = LOOPS[loop].repeat(keys, jumps, span);
    let lap = first.t + Math.floor((start - first.t) / period) * period;
    for (; lap <= end; lap += period) {
      for (const offset of offsets) {
        const t = lap + offset;
        if (t >= start && t <= end) moments.add(t);
      }
    }
  };
  addRepeats(track.before, from, Math.min(to, first.t));
  addRepeats(track.after, Math.max(from, last.t), to);
  return [...moments].sort((a, b) => a - b);
}

/**
 * Thins points to draw straight lines between: a point within `tolerance` of the line from the last
 * kept point to its next neighbour is dropped. The first and last points are always kept, and so is
 * every corner.
 */
export function simplify<P extends { at: Micros; value: number }>(
  points: readonly P[],
  tolerance: number,
): P[] {
  if (points.length === 0) return [];
  const kept: P[] = [points[0]!];
  for (let i = 1; i < points.length - 1; i++) {
    const a = kept[kept.length - 1]!;
    const here = points[i]!;
    const b = points[i + 1]!;
    const online = a.value + ((b.value - a.value) * (here.at - a.at)) / (b.at - a.at);
    if (Math.abs(here.value - online) > tolerance) kept.push(here);
  }
  if (points.length > 1) kept.push(points[points.length - 1]!);
  return kept;
}
