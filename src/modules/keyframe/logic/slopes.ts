import { clamp01, deepEqual, MICROS_PER_SECOND } from "@/core";
import type { KeyOwner } from "@/modules/animation";
import {
  bends,
  easeOfHandles,
  easeValue,
  goesForward,
  segmentHandles,
  type KeyEase,
  type Keyframe,
  type KeyTrack,
  type SegmentHandles,
} from "@/modules/project";
import type { Handled, SideHandle } from "../keyframe.graph.types";
import { keyframeConfig } from "../keyframe.config";
import type { KeySide } from "../keyframe.types";

const { leastReach, slopeStep, speedSlack } = keyframeConfig.graph;

/** Both handles off: each sits on its key, without a length. */
const OFF: SegmentHandles = { out: { x: 0, v: 0 }, in: { x: 1, v: 0 } };

/** How much the value changes on the way between two keys: 1 when it isn't a number. */
export const changeOf = ({ value: from }: Keyframe, { value: to }: Keyframe) =>
  typeof from === "number" && typeof to === "number" ? to - from : 1;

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
  const sign = side === "out" ? 1 : -1;
  const reach = reachOf(handles, side);
  if (reach >= leastReach) return (sign * handles[side].v) / reach;
  const other = side === "out" ? "in" : "out";
  const away = 1 - reachOf(handles, other);
  return reachOf(handles, other) >= leastReach && away >= leastReach
    ? (change + sign * handles[other].v) / away
    : change;
}

/** The same for a curve without handles, measured one step inside: right at a key a hold jumps. */
function measuredSlope(ease: KeyEase | undefined, side: KeySide, from: number, change: number) {
  const start = side === "out" ? slopeStep : 1 - 2 * slopeStep;
  const at = (u: number) => easeValue(ease, u, from, from + change);
  return (at(start + slopeStep) - at(start)) / slopeStep;
}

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
  const change = changeOf(from, to);
  const seconds = (owner.toTimeline(to.t) - owner.toTimeline(from.t)) / MICROS_PER_SECOND;
  const handles = bends(from) ? segmentHandles(from.ease, change) : OFF;
  const start = typeof from.value === "number" ? from.value : 0;
  const slope = handles
    ? handleSlope(handles, side, change)
    : measuredSlope(from.ease, side, start, change);
  return {
    side,
    left,
    seconds,
    change,
    ...(handles && { handles }),
    reach: handles ? reachOf(handles, side) : 0,
    // `|| 0`: a falling value would otherwise stand still at -0.
    speed: seconds > 0 ? slope / seconds || 0 : 0,
  };
}

/** Whether this side's handle is off: on its key, without a length. */
export const isOff = ({ handles, side }: SideHandle): boolean =>
  handles !== undefined && none(handles, side);

/** The segment's curve with this side's handle there, kept from sending time back; linear when both are off. */
export function withSide(
  { side, change, handles = OFF }: SideHandle,
  handle: SegmentHandles["out"],
): KeyEase {
  const next = { ...handles, [side]: handle };
  if (none(next, "out") && none(next, "in")) return { kind: "linear" };
  return forwardBezier(handledEase(next, change));
}

/** The segment's curve with this side's handle off. */
export const withoutSide = (side: SideHandle): KeyEase => withSide(side, OFF[side.side]);

/** The segment's curve with this side's handle as long in time, at another speed. One with no reach stays. */
export function turned(at: SideHandle, speed: number): KeyEase {
  const { side, reach, seconds, handles = OFF } = at;
  const { x, v } = handles[side];
  const sign = side === "out" ? 1 : -1;
  return withSide(at, { x, v: reach < leastReach ? v : sign * speed * reach * seconds });
}

/** Whether a side already has this speed, but for the decimals its curve is saved with. */
const hasSpeed = (at: SideHandle, speed: number): boolean =>
  at.handles !== undefined &&
  at.reach >= leastReach &&
  deepEqual(turned(at, speed), withSide(at, at.handles[at.side]));

/** Whether the value goes through the key at `i` at one speed: its two handles are one straight line. */
export function inLine(owner: KeyOwner, track: KeyTrack, i: number): boolean {
  const before = sideHandle(owner, track, i, "in");
  const after = sideHandle(owner, track, i, "out");
  if (!before || !after) return false;
  const [a, b] = [before.speed, after.speed];
  const same = Math.abs(a - b) <= speedSlack * Math.max(Math.abs(a), Math.abs(b));
  return same || hasSpeed(before, b) || hasSpeed(after, a);
}
