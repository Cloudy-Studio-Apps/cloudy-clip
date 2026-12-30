import { clamp, deepEqual, type Micros } from "@/core";
import type { Clip, KeyLoop, KeyTrack, KeyValue, Keyframe } from "../project.types";
import { blendProgress, BLENDS, inRange } from "./blend";
import { contentTime, clampToClip } from "./content";
import { cornerOf, easeProgress, jumpTimes, kindOf } from "./ease";
import { LOOPS, repeatTimes } from "./loops";
import { applyPlan, planOf } from "./plan";

/** Where a time outside the keys falls once the track repeats on that side, and the laps it adds up. */
function folded(track: KeyTrack, first: Keyframe, last: Keyframe, t: Micros) {
  const loop = t < first.t ? track.before : t > last.t ? track.after : undefined;
  const span = last.t - first.t;
  if (!loop || span <= 0) return { at: t, laps: 0 };
  const { into, laps } = LOOPS[loop].fold(t - first.t, span);
  return { at: first.t + into, laps: loop === "offset" ? laps : 0 };
}

/**
 * The time between a track's keys whose value shows at `t`, so a key written there shows at `t` and
 * leaves the laps as long as they are. `t` itself on a track that doesn't repeat.
 */
export function timeInKeys(track: KeyTrack, t: Micros): Micros {
  const first = track.keys[0];
  const last = track.keys[track.keys.length - 1];
  // One key makes no laps yet.
  if (!first || !last || first.t === last.t || !(track.before || track.after)) return t;
  return clamp(folded(track, first, last, t).at, first.t, last.t);
}

/** The last key at or before `at`, which must be between the first key and the last. */
function leftKeyAt(keys: readonly Keyframe[], at: Micros): number {
  let low = 0;
  let high = keys.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (keys[middle]!.t <= at) low = middle;
    else high = middle;
  }
  return low;
}

/**
 * The key whose own value shows at `at`: the first one until its time, the last one from its time on;
 * undefined between them. Right on the first key its curve may have jumped already.
 */
function endAt(keys: readonly Keyframe[], at: Micros): number | undefined {
  const first = keys[0]!;
  const last = keys.length - 1;
  if (at < first.t || (at === first.t && easeProgress(first.ease, 0) === 0)) return 0;
  return at >= keys[last]!.t ? last : undefined;
}

/** How much of the time from key `a` to key `b` has passed at `at`, 0 to 1. */
const shareBetween = (a: Keyframe, b: Keyframe, at: Micros) => (at - a.t) / (b.t - a.t);

/**
 * Where a time falls on a track, repeats folded: the key at or before it and how far along the way
 * to the next one its curve is (`blendProgress`). Outside the keys it is the nearest one, at 0.
 */
export function keyProgress(track: KeyTrack, t: Micros): { index: number; progress: number } {
  const keys = track.keys;
  const first = keys[0]!;
  const last = keys[keys.length - 1]!;
  const { at } = folded(track, first, last, t);
  const end = endAt(keys, at);
  if (end !== undefined) return { index: end, progress: 0 };
  const index = leftKeyAt(keys, at);
  const a = keys[index]!;
  return {
    index,
    progress: blendProgress(track, a.ease, shareBetween(a, keys[index + 1]!, at)),
  };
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
  const endIndex = endAt(keys, at);
  const end = endIndex === undefined ? undefined : keys[endIndex];
  if (end && laps === 0) return end.value;
  let value: KeyValue;
  if (end) value = end.value;
  else {
    const i = leftKeyAt(keys, at);
    const a = keys[i]!;
    const b = keys[i + 1]!;
    value = BLENDS[track.blend].between(track, a, b, shareBetween(a, b, at));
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
  if (cornerOf(ease) === 1) return true;
  return (
    deepEqual(value, track.keys[i + 1]!.value) && !(ease && kindOf(ease).movesBetweenEqualKeys)
  );
}

/**
 * The clip as it is at a timeline time: every keyed value written in place, shared ones under
 * their own key and the rest in `props`. A value with a track of its own wins over the whole it
 * sits in. The saved clip is untouched; one with nothing keyed comes back as itself, and a track
 * without keys is skipped. Shared values may come out partial (`clipTransform` fills in the rest).
 */
export function animatedClip(clip: Clip, time: Micros): Clip {
  if (!clip.animation) return clip;
  return applyPlan(clip, planOf(clip.animation), contentTime(clip, time));
}

/** The clip as it is at a timeline time brought into the clip. */
export function clipShownAt(clip: Clip, time: Micros): Clip {
  return animatedClip(clip, clampToClip(clip, time));
}

/** The times of the jumps the curves make between keys, counted from the first key. */
function jumpOffsets(keys: readonly Keyframe[]): Micros[] {
  const origin = keys[0]!.t;
  return keys.flatMap(({ t, ease }, i) => {
    const next = keys[i + 1];
    return next ? jumpTimes(ease, next.t - t).map((jump) => t - origin + jump) : [];
  });
}

/**
 * The times in `from..to`, in order, where a track has a key or its curve jumps or turns a corner
 * (`hold`, `steps`, `curve`), the repeats before the first key and after the last included: where its
 * value starts or stops changing, or jumps. Times are the keys' own: content time for a clip's keys,
 * timeline time for a track's volume line.
 */
export function keyMoments(track: KeyTrack, from: Micros, to: Micros): Micros[] {
  const first = track.keys[0];
  const last = track.keys[track.keys.length - 1];
  if (!first || !last) return [];
  const keys = track.keys.map((key) => key.t - first.t);
  const jumps = jumpOffsets(track.keys);
  const own = [...keys, ...jumps].map((offset) => first.t + offset);
  const moments = new Set(own.filter((t) => t >= from && t <= to));
  const addRepeats = (loop: KeyLoop | undefined, start: Micros, end: Micros) => {
    if (!loop) return;
    for (const t of repeatTimes(loop, keys, jumps, first.t, start, end)) moments.add(t);
  };
  addRepeats(track.before, from, Math.min(to, first.t));
  addRepeats(track.after, Math.max(from, last.t), to);
  return [...moments].sort((a, b) => a - b);
}

/**
 * Thins points in time order to draw straight lines between: none of the dropped ones is farther
 * than `tolerance` from the line drawn between the kept ones on its two sides. The first and last
 * points are always kept, and so are both sides of a jump (points sharing a time). One look at each
 * point, however long the stretch.
 */
export function simplify<P extends { at: Micros; value: number }>(
  points: readonly P[],
  tolerance: number,
): P[] {
  const first = points[0];
  if (!first) return [];
  const kept: P[] = [first];
  let from = first;
  let before = first;
  // The slopes of the lines from `from` that pass every point since within the tolerance.
  let low = -Infinity;
  let high = Infinity;
  const keep = (point: P) => {
    if (point !== from) kept.push(point);
    from = point;
    low = -Infinity;
    high = Infinity;
  };
  for (const here of points.slice(1)) {
    if (here.at === before.at) {
      keep(before);
      keep(here);
    } else {
      const slope = (here.value - from.value) / (here.at - from.at);
      if (slope < low || slope > high) keep(before);
      const span = here.at - from.at;
      low = Math.max(low, (here.value - tolerance - from.value) / span);
      high = Math.min(high, (here.value + tolerance - from.value) / span);
    }
    before = here;
  }
  keep(before);
  return kept;
}
