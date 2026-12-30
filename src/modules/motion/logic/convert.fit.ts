/** Finds the curves from key to key that play a field's course: those it has where they fit, else new ones. */
import { clamp } from "@/core";
import { easeOfHandles, easeValue, type KeyEase } from "@/modules/project";
import type { Course, Piece, Stop } from "../motion.convert.types";
import { motionConfig } from "../motion.config";
import { cutOf } from "./convert.curves";

const { samples, least, slope } = motionConfig.convert;

/** Whether two values are one: what lies between is rounding. */
export const isLevel = (a: number, b: number) => Math.abs(a - b) <= motionConfig.convert.level;

/** The value a course has right before a stop, or on it where it doesn't jump there. */
function arriving({ tolerance, value }: Course, { time }: Stop): number {
  const [before, there] = [value(time - 1), value(time)];
  return Math.abs(there - before) > tolerance ? before : there;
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
  for (const time of [...evenly, ...atCorners]) {
    const key = course.toKey(time);
    // Under 1x several moments share a key time, and the last ones that of the next key.
    if (key >= to.key) continue;
    const share = (key - from.key) / (to.key - from.key);
    const shown = course.held(easeValue(ease, share, start, end));
    if (!course.same(shown, course.value(time))) return false;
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
  return easeOfHandles(
    {
      out: { x: 1 / 3, v: speed(from, start, 1) / 3 },
      in: { x: 2 / 3, v: -speed(to, end, -1) / 3 },
    },
    end - start,
  );
}

/** The pieces from one stop to another, as few as play the course. */
export function fitted(course: Course, from: Stop, to: Stop): Piece[] {
  const start = course.value(from.time);
  const end = arriving(course, to);
  const curves = course.curves(from, to);
  const piece = (ease: KeyEase | undefined): Piece => ({ from, to, start, end, ease });
  const own = curves.flatMap((curve) => cutOf(curve, from.key, to.key));
  const known = [
    ...(isLevel(start, end) ? [{ ease: undefined }] : []),
    ...own,
    { ease: undefined },
  ];
  const corners = curves
    .flatMap((curve) => curve.corners)
    .filter(({ key, time }) => key > from.key && key < to.key && time > from.time && time < to.time)
    .sort((a, b) => a.key - b.key);
  for (const { ease } of known) if (plays(course, piece(ease), corners)) return [piece(ease)];

  if (corners.length === 0) {
    const made = piece(bent(course, from, to, start, end));
    if (plays(course, made, [])) return [made];
    if (to.time - from.time <= least || to.key - from.key < 2) return [piece(undefined)];
    const time = Math.floor((from.time + to.time) / 2);
    corners.push({ time, key: clamp(course.toKey(time), from.key + 1, to.key - 1) });
  }
  const stops = [from, ...corners.filter(({ key }, i) => key !== corners[i - 1]?.key), to];
  return stops.slice(1).flatMap((stop, i) => fitted(course, stops[i]!, stop));
}
