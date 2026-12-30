import { clamp01, MICROS_PER_SECOND, roundTo, type Micros } from "@/core";
import type { KeyOwner } from "@/modules/animation";
import {
  bends,
  cornerOf,
  EASE_KINDS,
  easeOfHandles,
  easeValue,
  goesForward,
  projectConfig,
  segmentHandles,
  type KeyEase,
  type KeyTrack,
  type SegmentHandles,
} from "@/modules/project";
import type { Handled, SideHandle } from "../keyframe.graph.types";
import { keyframeConfig } from "../keyframe.config";
import type { KeySide } from "../keyframe.types";
import { graphNumber } from "./progress";

const { leastReach, slopeStep, speedSlack, paceStep } = keyframeConfig.graph;

/** Both handles off: each sits on its key, without a length. */
const OFF: SegmentHandles = { out: { x: 0, v: 0 }, in: { x: 1, v: 0 } };

/** Which way in time a side's handle points: on from its key, or back. */
export const signOf = (side: KeySide) => (side === "out" ? 1 : -1);

/** The key's other side, which is also the segment's other end. */
export const otherSide = (side: KeySide): KeySide => (side === "out" ? "in" : "out");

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

/** The curve with both handles brought between the keys when time would go back. */
export function forwardBezier<E extends Handled>(ease: E): E {
  const { x1, x2 } = ease;
  // Between the keys no pair of handles sends time back.
  return goesForward(x1, x2) ? ease : { ...ease, x1: clamp01(x1), x2: clamp01(x2) };
}

/**
 * The curve two handles make, before `forwardBezier`. Two level ones are the same curve on any change:
 * a bezier, which eases once values that are equal differ.
 */
export function handledEase(handles: SegmentHandles, change: number): Handled {
  const level = handles.out.v === 0 && handles.in.v === 0;
  return easeOfHandles(handles, level ? 1 : change) as Handled;
}

/** Whether a side's handle is off. */
const none = (handles: SegmentHandles, side: KeySide) =>
  handles[side].x === OFF[side].x && handles[side].v === 0;

/** How far a side's handle reaches into the segment, 0 to 1. */
const reachOf = (handles: SegmentHandles, side: KeySide) =>
  side === "out" ? handles.out.x : 1 - handles.in.x;

/**
 * How fast the value moves at one end of a segment, in units for the whole of its length. A handle
 * without a reach has no direction: it is then towards the other handle, or the segment's end when
 * that has none either.
 */
function handleSlope(handles: SegmentHandles, side: KeySide, change: number): number {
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
  const left = side === "out" ? i : i - 1;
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

/** The curve these handles make on a segment, kept from sending time back; linear when both are off. */
function curveOf(handles: SegmentHandles, change: number): KeyEase {
  if (none(handles, "out") && none(handles, "in")) return { kind: "linear" };
  return forwardBezier(handledEase(handles, change));
}

/** The segment's curve with this side's handle there. */
export const withSide = (
  { side, change, handles = OFF }: SideHandle,
  handle: SegmentHandles["out"],
): KeyEase => curveOf({ ...handles, [side]: handle }, change);

/** The segment's curve with this side's handle off. The other one keeps its numbers, also between equal keys. */
export function withoutSide({ side, change, ease }: SideHandle): KeyEase {
  const by = readingChange(ease, change);
  return curveOf({ ...(segmentHandles(ease, by) ?? OFF), [side]: OFF[side] }, by);
}

/**
 * How far a handle without a reach comes out: as an even move's, but not past the end of the other one,
 * where the speed it takes would throw the value outside the move.
 */
function comingReach(handles: SegmentHandles, side: KeySide): number {
  const even = reachOf(projectConfig.ease.evenHandles, side);
  const reach = Math.min(even, 1 - reachOf(handles, otherSide(side)));
  return reach < leastReach ? even : reach;
}

/** Where this side's handle ends when it reaches so far (0 to 1) at a speed. */
export function handleAtSpeed(
  { side, seconds }: SideHandle,
  long: number,
  speed: number,
): SegmentHandles["out"] {
  // Rounded as it is saved, so the speed is the one asked for.
  const x = roundTo(side === "out" ? long : 1 - long, projectConfig.ease.decimals);
  const reach = side === "out" ? x : 1 - x;
  return { x, v: signOf(side) * speed * reach * seconds };
}

/**
 * The segment's curve with this side's handle at another speed and as long in time as it is. One without a
 * reach comes out (`comingReach`). For a curve that has `handles`.
 */
export function turned(at: SideHandle, speed: number): KeyEase {
  const long = at.reach < leastReach ? comingReach(at.handles ?? OFF, at.side) : at.reach;
  return withSide(at, handleAtSpeed(at, long, speed));
}

/** The segment's curve with this side's handle out, at the speed the curve has there. The other one keeps its shape. */
export function withOwnSide(at: SideHandle): KeyEase {
  const { side, ease } = at;
  const change = readingChange(ease, at.change);
  const handles = segmentHandles(ease, change) ?? OFF;
  // Over a segment one second long, so the speed is the slope.
  return turned({ ...at, change, handles, seconds: 1 }, handleSlope(handles, side, change));
}

/** How far off a side's speed can be because its curve is saved with `decimals`: its reach and height by half of the last one. */
function roundingOf({ ease, handles, change, reach, seconds, speed }: SideHandle): number {
  if (!ease || !handles || reach < leastReach || seconds <= 0) return 0;
  const half = 10 ** -projectConfig.ease.decimals / 2;
  // What a height of 1 is worth: the change, or one of the value's own units.
  const unit = EASE_KINDS[ease.kind].movesBetweenEqualKeys ? 1 : Math.abs(change);
  return (half * (unit / seconds + Math.abs(speed))) / (reach - half);
}

/** Whether the value goes through the key at `i` at one speed: its two handles are one straight line. */
export function inLine(owner: KeyOwner, track: KeyTrack, i: number): boolean {
  const before = sideHandle(owner, track, i, "in");
  const after = sideHandle(owner, track, i, "out");
  if (!before || !after) return false;
  const [a, b] = [before.speed, after.speed];
  const slack = speedSlack * Math.max(Math.abs(a), Math.abs(b));
  return Math.abs(a - b) <= slack + roundingOf(before) + roundingOf(after);
}
