// One side of a key: its handles, how far they reach and how fast the value moves there.
import { MICROS_PER_SECOND, type Micros } from "@/core";
import {
  bends,
  cornerOf,
  EASE_KINDS,
  easeValue,
  projectConfig,
  segmentHandles,
  type KeyEase,
  type KeyTrack,
  type SegmentHandles,
} from "@/modules/project";
import { animationConfig } from "../animation.config";
import type { KeySide, SideHandle } from "../animation.sides.types";
import type { KeyOwner } from "../animation.types";

const { leastReach, slopeStep, speedSlack, paceStep } = animationConfig.sides;

/** Both handles off: each sits on its key, without a length. */
export const OFF: SegmentHandles = { out: { x: 0, v: 0 }, in: { x: 1, v: 0 } };

/** The two sides of a key, in the order of time. */
export const SIDES: readonly KeySide[] = ["in", "out"];

/** Where in the track the segment on this side of the key at `i` starts. */
export const leftOf = (i: number, side: KeySide) => (side === "out" ? i : i - 1);

/** Which way in time a side's handle points: on from its key, or back. */
export const signOf = (side: KeySide) => (side === "out" ? 1 : -1);

/** The key's other side, which is also the segment's other end. */
export const otherSide = (side: KeySide): KeySide => (side === "out" ? "in" : "out");

/**
 * A share of the segment counted from this side's key, 0 to 1, for one counted from the segment's start; and
 * the other way round.
 */
export const fromSide = (side: KeySide, share: number) => (side === "out" ? share : 1 - share);

/**
 * The number a key sits at on the graph: its value, or its place in the track where values aren't
 * numbers.
 */
export const graphNumber = (track: KeyTrack, i: number): number =>
  track.blend === "number" ? (track.keys[i]!.value as number) : i;

/** How much the graph changes from the key at `left` to the next: 1 where values aren't numbers. */
export const changeOf = (track: KeyTrack, left: number) =>
  graphNumber(track, left + 1) - graphNumber(track, left);

/**
 * The change to read a curve's handles by, and to write them back, so none of its numbers is lost: 1,
 * since most curves are measured by the change, whatever it is. One whose heights are in the value's own
 * units (it can move between equal keys) needs the segment's.
 */
export const readingChange = (ease: KeyEase | undefined, change: number) =>
  ease && EASE_KINDS[ease.kind].movesBetweenEqualKeys ? change : 1;

/** Whether a side's handle is off. */
export const none = (handles: SegmentHandles, side: KeySide) =>
  handles[side].x === OFF[side].x && handles[side].v === 0;

/** How far a side's handle reaches into the segment, 0 to 1. */
export const reachOf = (handles: SegmentHandles, side: KeySide) => fromSide(side, handles[side].x);

/**
 * How fast the value moves at one end of a segment, in units for the whole of its length. A handle
 * without a reach has no direction: it is then towards the other handle, or the segment's end when
 * that has none either.
 */
export function handleSlope(handles: SegmentHandles, side: KeySide, change: number): number {
  const sign = signOf(side);
  const reach = reachOf(handles, side);
  if (reach >= leastReach) return (sign * handles[side].v) / reach;
  const other = otherSide(side);
  const away = 1 - reachOf(handles, other);
  return reachOf(handles, other) >= leastReach && away >= leastReach
    ? (change + sign * handles[other].v) / away
    : change;
}

/**
 * The same for a curve without handles, measured one step inside. One that waits and then jumps stands
 * still at both ends, wherever its jump is.
 */
function measuredSlope(ease: KeyEase | undefined, side: KeySide, from: number, change: number) {
  if (cornerOf(ease) !== undefined) return 0;
  const start = side === "out" ? slopeStep : 1 - 2 * slopeStep;
  const at = (u: number) => easeValue(ease, u, from, from + change);
  return (at(start + slopeStep) - at(start)) / slopeStep;
}

/** How much of the timeline passes for each unit of the keys' own time, at a time of theirs. */
export const paceAt = (owner: KeyOwner, t: Micros): number =>
  (owner.toTimeline(t + paceStep) - owner.toTimeline(t - paceStep)) / (2 * paceStep);

/** One side of the key at `i`; undefined where it has no segment, and on a track whose values jump. */
export function sideHandle(
  owner: KeyOwner,
  track: KeyTrack,
  i: number,
  side: KeySide,
): SideHandle | undefined {
  const left = leftOf(i, side);
  const from = track.keys[left];
  const to = track.keys[left + 1];
  if (!from || !to || track.blend === "step") return undefined;
  const change = changeOf(track, left);
  // One pace for both sides of a key, so they compare however its times round.
  const seconds = ((to.t - from.t) * paceAt(owner, track.keys[i]!.t)) / MICROS_PER_SECOND;
  const handles = bends(from) ? segmentHandles(from.ease, change) : OFF;
  const slope = handles
    ? handleSlope(handles, side, change)
    : measuredSlope(from.ease, side, graphNumber(track, left), change);
  return {
    side,
    left,
    seconds,
    change,
    ...(from.ease && { ease: from.ease }),
    ...(handles && { handles }),
    reach: handles ? reachOf(handles, side) : 0,
    // `|| 0`: a falling value would otherwise stand still at -0.
    speed: seconds > 0 ? slope / seconds || 0 : 0,
  };
}

/** Whether this side's handle is off: on its key, without a length. */
export const isOff = ({ handles, side }: SideHandle): boolean =>
  handles !== undefined && none(handles, side);

/**
 * How far off a side's speed can be because its curve is saved with `decimals`: its reach and
 * height by half of the last one.
 */
function roundingOf({ ease, handles, change, reach, seconds, speed }: SideHandle): number {
  if (!ease || !handles || reach < leastReach || seconds <= 0) return 0;
  const half = 10 ** -projectConfig.ease.decimals / 2;
  // What a height of 1 is worth: the change, or one of the value's own units.
  const unit = EASE_KINDS[ease.kind].movesBetweenEqualKeys ? 1 : Math.abs(change);
  return (half * (unit / seconds + Math.abs(speed))) / (reach - half);
}

/**
 * The one speed for a key whose sides have these two: theirs when they are the same, never more than twice
 * the slower one, and 0 at a peak, a dip or beside a side that stands still.
 */
export const meetingSpeed = (a: number, b: number) => (a * b > 0 ? (2 * a * b) / (a + b) : 0);

/** Whether the value goes through the key at `i` at one speed: its two handles are one straight line. */
export function inLine(owner: KeyOwner, track: KeyTrack, i: number): boolean {
  const before = sideHandle(owner, track, i, "in");
  const after = sideHandle(owner, track, i, "out");
  if (!before || !after) return false;
  const [a, b] = [before.speed, after.speed];
  const slack = speedSlack * Math.max(Math.abs(a), Math.abs(b));
  return Math.abs(a - b) <= slack + roundingOf(before) + roundingOf(after);
}
