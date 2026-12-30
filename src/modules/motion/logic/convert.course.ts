/** The course of one field while a part plays, and the stops where its curves change. */
import type { Micros } from "@/core";
import type { KeyField, KeyOwner } from "@/modules/animation";
import {
  cornerOf,
  inRange,
  isUnder,
  keyMoments,
  kindOf,
  nearestFrame,
  projectConfig,
  trackValue,
  type Clip,
  type ClipMotion,
  type KeyTrack,
  type MotionField,
  type MotionPart,
  type SpanPoint,
} from "@/modules/project";
import { motionConfig } from "../motion.config";
import { notConvertible } from "../motion.guards";
import type { Course, FieldPlan, Goal, Move, Stop } from "../motion.convert.types";
import { movesOf, ownCurve } from "./convert.curves";

const { level, tolerance } = motionConfig.convert;
const { jumpSlack } = projectConfig.keys;

/** When a move's corners show: the first whole µs past each. */
const cornersOf = ({ from, to, corners }: Move): Micros[] =>
  corners.map((u) => Math.ceil(from + u * (to - from) - jumpSlack));

/** The same for a field's own curve: one that jumps at once shows its key's value first when it is played backwards. */
const ownCorners = (own: Move): Micros[] =>
  cornerOf(own.ease) === 0 ? [own.from + 1, ...cornersOf(own)] : cornersOf(own);

const endOf = (clip: Clip) => clip.start + clip.duration;

/** Everything about one field for `stopsOf` and `fitted`. */
export function planOf(
  clip: Clip & { motion: ClipMotion },
  part: MotionPart,
  name: MotionField,
  owner: KeyOwner,
  field: KeyField,
  goal: Goal,
): FieldPlan {
  const old = owner.animation[field.path];
  const moves = movesOf(clip, part, name);
  const wrap = field.wrap ?? 0;
  const held = (value: number) => inRange(field, value);
  const seen = { from: clip.start, to: endOf(clip) };
  // Where the part hides the clip only its opacity counts.
  if (name !== "opacity" && part === "in") seen.from = Math.max(seen.from, moves[0]!.from);
  if (name !== "opacity" && part === "out") seen.to = Math.min(seen.to, moves[0]!.to);
  const placed = name === "x" || name === "y";
  const from = part !== "loop" && placed && clip.motion[part]!.origin !== undefined;
  const beside = Object.entries(from ? owner.animation : {})
    .filter(
      ([path]) =>
        path !== field.path && motionConfig.convert.turning.some((one) => isUnder(path, one)),
    )
    .map(([, track]) => track);
  /** A corner of the part, on no frame's wrong side: under 1x the µs before it can share its key time. */
  const cornerAt = (time: Micros): Stop => {
    const key = owner.toKeyTime(time);
    const late = course.onFrame(time - 1) && owner.toKeyTime(time - 1) === key;
    return { time, key: late ? key + 1 : key };
  };
  const course: Course = {
    tolerance: tolerance[name],
    held,
    seen,
    value(time) {
      const value = goal(time).moved[name];
      // Rounding aside, a value past what a key can hold would stop there.
      if (time >= seen.from && time < seen.to && Math.abs(held(value) - value) > level)
        course.refuse("range");
      return value;
    },
    rests(time) {
      const { own, moved } = goal(time);
      return Math.abs(own[name] - moved[name]) <= level;
    },
    same(a, b) {
      const apart = Math.abs(a - b);
      return (wrap ? Math.abs(apart - Math.round(apart / wrap) * wrap) : apart) <= tolerance[name];
    },
    toKey: (time) => owner.toKeyTime(time),
    onFrame: (time) => nearestFrame(time, 2 * owner.fps) === time,
    stopAt(key) {
      let time = owner.toTimeline(key);
      if (owner.toKeyTime(time) < key) time++;
      // Under 1x several moments share a key time.
      while (owner.toKeyTime(time - 1) >= key) time--;
      return { time, key };
    },
    curves(from, to) {
      const own = old && ownCurve(old, from.key, to.key);
      const move = moves.find((one) => one.from <= from.time && one.to >= to.time);
      return {
        ...(own && { own: { ...own, corners: ownCorners(own).map(course.stopAt) } }),
        ...(move && {
          part: {
            from: move.from === from.time ? from.key : owner.toKeyTime(move.from),
            to: move.to === to.time ? to.key : owner.toKeyTime(move.to),
            ease: move.ease,
            corners: cornersOf(move).map(cornerAt),
          },
        }),
      };
    },
    refuse(reason) {
      throw notConvertible(clip.id, reason, field.label);
    },
  };
  return { clip, part, owner, field, old, beside, moves, course };
}

/** Whether a track repeats, so all of it shows at other times too. */
export const repeats = (track: KeyTrack | undefined): boolean =>
  track !== undefined && (track.before !== undefined || track.after !== undefined);

/**
 * The time the part has keys in: where it plays in the clip, and as far as a curve that can't be cut goes on
 * outside it. The opacity's takes in the time the part hides the clip.
 */
function stretchOf({ clip, part, field, old, moves }: FieldPlan): { from: Micros; to: Micros } {
  const { start } = clip;
  const end = endOf(clip);
  const whole = part === "loop" || repeats(old);
  const hides = field.path === motionConfig.convert.paths.opacity;
  const across = (edge: Micros) =>
    moves.find(
      ({ from, to, ease }) => from < edge && to > edge && ease && kindOf(ease).uncuttable === true,
    );
  const from = whole || (hides && part === "in") ? start : Math.max(start, moves[0]!.from);
  const to = whole || (hides && part === "out") ? end : Math.min(end, moves[0]!.to);
  return { from: across(start)?.from ?? from, to: across(end)?.to ?? to };
}

/**
 * A track's own keys between two of its times, laps written out. A lap that starts over shows its last key's value
 * right on that key and begins 1 µs later; the ones after it begin on the key.
 */
function ownStops(track: KeyTrack, low: Micros, high: Micros): SpanPoint[] {
  if (!repeats(track)) return track.keys.filter(({ t }) => t > low && t < high);
  const { t: seam } = track.keys.at(-1)!;
  const startsOver = track.after !== undefined && track.after !== "pingpong";
  const times = keyMoments(track, low, high).flatMap((t) =>
    startsOver && t === seam ? [t, t + 1] : [t],
  );
  return times.map((t) => ({ t, value: trackValue(track, t) }));
}

/** Where keys go before any curve is cut, in order: the ends of the part's moves and the field's own keys. */
export function stopsOf(plan: FieldPlan): Stop[] {
  const { clip, part, owner, old, beside, moves, course } = plan;
  const { from, to } = stretchOf(plan);
  if (to <= from) return [];
  const stop = (time: Micros): Stop => ({
    time,
    // The last moment a key of the clip can have.
    key: owner.toKeyTime(time === endOf(clip) ? owner.end : time),
  });
  const stopOn = ({ t, value }: SpanPoint): Stop => ({
    ...course.stopAt(t),
    value: Number(value),
  });
  const [first, last] = [stop(from), stop(to)];
  const stops = [first, last];
  for (const move of moves) {
    for (const time of [move.from, move.to]) if (time > from && time < to) stops.push(stop(time));
  }
  for (const track of beside) {
    stops.push(...keyMoments(track, first.key, last.key).map(course.stopAt));
  }
  if (old) {
    stops.push(...ownStops(old, first.key, last.key).map(stopOn));
  }
  // On the side where the clip rests, what is there now goes on: up to the field's next key, whose curve is cut, or
  // to the clip's end.
  const whole = part === "loop" || repeats(old);
  if (!whole && part === "in" && to < endOf(clip)) {
    const next = old?.keys.find(({ t }) => t > last.key);
    stops.push(next ? stopOn(next) : stop(endOf(clip)));
  }
  if (!whole && part === "out" && from > clip.start) {
    const previous = old?.keys.filter(({ t }) => t < first.key).at(-1);
    stops.push(previous ? stopOn(previous) : stop(clip.start));
  }
  // On one key the part's moment counts, and the value of the field's.
  const byKey = new Map<Micros, Stop>();
  for (const one of stops) byKey.set(one.key, { ...one, ...byKey.get(one.key) });
  const sorted = [...byKey.values()].sort((a, b) => a.key - b.key);
  // Over 1x two key times can share a moment: the later one's value shows.
  return sorted.filter((one, i) => !(sorted[i + 1] && sorted[i + 1]!.time <= one.time));
}
