/** Finds the curves from key to key that play a field's course: those it has where they fit, else new ones. */
import { clamp, type Micros } from "@/core";
import { easeOfHandles, easeValue, projectConfig, type KeyEase } from "@/modules/project";
import type { Course, Curve, Piece, Stop } from "../motion.convert.types";
import { motionConfig } from "../motion.config";
import { cutOf } from "./convert.curves";

const { samples, least, slope } = motionConfig.convert;
const { flatChange } = projectConfig.ease;

/** Whether two values are one: what lies between is rounding. */
export const isLevel = (a: number, b: number) => Math.abs(a - b) <= motionConfig.convert.level;

/** Whether the course jumps at a moment: a fast one can pass the tolerance in every µs, but no step of it stands out. */
function jumpsAt({ tolerance, value }: Course, time: Micros): boolean {
  const step = (at: Micros) => Math.abs(value(at) - value(at - 1));
  const here = step(time);
  return here > tolerance + 2 * Math.min(step(time - 1), step(time + 1));
}

/** The value a course has right before a stop, or on it where it doesn't jump there: its own key's when that is it. */
function arriving(course: Course, { time, value: own }: Stop): number {
  const { tolerance, value, rests } = course;
  const end = value(jumpsAt(course, time) ? time - 1 : time);
  return own !== undefined && rests(time) && Math.abs(own - end) <= tolerance ? own : end;
}

/** Whether a curve between two stops shows what the course has, wherever it is seen and on the frames at its corners. */
function plays(
  course: Course,
  { from, to, start, end, ease }: Piece,
  corners: readonly Stop[],
): boolean {
  const first = Math.max(from.time, course.seen.from);
  const last = Math.min(to.time, course.seen.to) - 1;
  const length = last - first;
  if (length < 0) return true;
  const count = clamp(Math.ceil(length / samples.step), samples.least, samples.most);
  const evenly = Array.from(
    { length: count + 1 },
    (_, i) => first + Math.round((length * i) / count),
  );
  const atCorners = corners
    .flatMap(({ time }) => [time - 1, time])
    .filter((time) => time >= first && time <= last && course.onFrame(time));
  const perKey = (to.time - from.time) / (to.key - from.key);
  const shared = Math.max(1, Math.ceil(perKey));
  for (const time of [...evenly, ...atCorners]) {
    const key = course.toKey(time);
    // Under 1x several moments share a key time, and the last ones that of the next key.
    if (key >= to.key) continue;
    const share = (key - from.key) / (to.key - from.key);
    const shown = course.held(easeValue(ease, share, start, end));
    if (course.same(shown, course.value(time))) continue;
    // Off by no more than the moments one key time stands for: no key does better. A jump on a frame is never off.
    const between = [time - shared, time + shared].some((near) => {
      const [a, b] = [course.value(time), course.value(near)];
      const jumps = perKey <= 1 && jumpsAt(course, Math.max(time, near));
      return (
        !jumps &&
        shown >= Math.min(a, b) - course.tolerance &&
        shown <= Math.max(a, b) + course.tolerance
      );
    });
    if (!between || atCorners.includes(time)) return false;
  }
  return true;
}

/** The bezier that leaves and arrives as fast as the course does. */
function bent(course: Course, from: Stop, to: Stop, start: number, end: number): KeyEase {
  const share = (time: number) => (course.toKey(time) - from.key) / (to.key - from.key);
  const step = Math.max(1, Math.round((to.time - from.time) * slope));
  /** How fast it goes at an end, per share of the piece, from two moments near it. */
  const speed = (edge: Stop, value: number, side: 1 | -1) => {
    const [near, far] = [edge.time + side * step, edge.time + 2 * side * step];
    const [a, b] = [near, far].map((time) => share(time) - share(edge.time)) as [number, number];
    if (a === 0 || a === b) return end - start;
    const [toNear, toFar] = [course.value(near) - value, course.value(far) - value];
    return ((toNear / a) * b - (toFar / b) * a) / (b - a);
  };
  const handles = {
    out: { x: 1 / 3, v: speed(from, start, 1) / 3 },
    in: { x: 2 / 3, v: -speed(to, end, -1) / 3 },
  };
  // Handles many times as tall as the change are kept in the value's units: any rounding of it would throw them far.
  const tallest = Math.max(Math.abs(handles.out.v), Math.abs(handles.in.v));
  const change = end - start;
  return easeOfHandles(handles, Math.abs(change) < tallest * flatChange ? 0 : change);
}

/** The first moment inside a piece at which the course jumps; undefined when it doesn't. */
function jumpIn(course: Course, from: Stop, to: Stop): Stop | undefined {
  for (let time = from.time + 1; time < to.time; time++) {
    if (!jumpsAt(course, time)) continue;
    const key = course.toKey(time);
    return key > from.key && key < to.key ? { time, key } : undefined;
  }
  return undefined;
}

/** The pieces from one stop to another, as few as play the course; refused when none do. */
export function fitted(course: Course, from: Stop, to: Stop): Piece[] {
  const { own, part } = course.curves(from, to);
  const corners = [own, part]
    .flatMap((curve) => curve?.corners ?? [])
    .filter(({ key, time }) => key > from.key && key < to.key && time > from.time && time < to.time)
    .sort((a, b) => a.key - b.key);
  const there = course.value(from.time);
  const end = arriving(course, to);
  const ownStart = from.value !== undefined && course.rests(from.time) ? from.value : there;
  const ownEnd = to.value !== undefined && course.rests(to.time) ? to.value : end;
  const start = Math.abs(ownStart - there) <= course.tolerance ? ownStart : there;
  const cuts = (curve: Curve | undefined) => (curve ? cutOf(curve, from.key, to.key) : []);
  const kept = cuts(own).map(({ ease }) => ({ start: ownStart, end: ownEnd, ease }));
  // A whole curve of the field, or one that jumps at once, whose key shows its own value only before it.
  const stays = from.value !== undefined && (to.value !== undefined || start !== ownStart);
  const known = [
    ...(stays ? kept : []),
    ...(isLevel(start, end) ? [{ start, end, ease: undefined }] : []),
    ...[...cuts(own), ...cuts(part), { ease: undefined }].map(({ ease }) => ({ start, end, ease })),
  ];
  for (const one of known) {
    const piece = { from, to, ...one };
    if (plays(course, piece, corners)) return [piece];
  }

  if (corners.length === 0) {
    const made = { from, to, start, end, ease: bent(course, from, to, start, end) };
    if (plays(course, made, [])) return [made];
    const jump = to.time - from.time <= least ? jumpIn(course, from, to) : undefined;
    if (jump) corners.push(jump);
    else {
      if (to.time - from.time <= least || to.key - from.key < 2) course.refuse("fast");
      const time = Math.floor((from.time + to.time) / 2);
      corners.push({ time, key: clamp(course.toKey(time), from.key + 1, to.key - 1) });
    }
  }
  const stops = [from, ...corners.filter(({ key }, i) => key !== corners[i - 1]?.key), to];
  return stops.slice(1).flatMap((stop, i) => fitted(course, stops[i]!, stop));
}
