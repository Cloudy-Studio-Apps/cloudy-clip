// The curves the handles of a segment make: one put elsewhere, taken off, brought out or turned to a speed.
import { clamp01, roundTo } from "@/core";
import {
  easeOfHandles,
  goesForward,
  projectConfig,
  segmentHandles,
  type KeyEase,
  type SegmentHandles,
} from "@/modules/project";
import type { Handled, SideHandle } from "../keyframe.graph.types";
import { keyframeConfig } from "../keyframe.config";
import type { KeySide } from "../keyframe.types";
import {
  fromSide,
  handleSlope,
  none,
  OFF,
  otherSide,
  reachOf,
  readingChange,
  signOf,
} from "./slopes";

const { leastReach } = keyframeConfig.graph;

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

/** The segment of this side read by `readingChange`, so its other handle keeps its numbers. */
const readBy = (at: SideHandle): SideHandle => {
  const change = readingChange(at.ease, at.change);
  return { ...at, change, handles: segmentHandles(at.ease, change) ?? OFF };
};

/**
 * The segment's curve with this side's handle off. The other one keeps its numbers, also between
 * equal keys.
 */
export const withoutSide = (at: SideHandle): KeyEase => withSide(readBy(at), OFF[at.side]);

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
  const x = roundTo(fromSide(side, long), projectConfig.ease.decimals);
  const reach = fromSide(side, x);
  return { x, v: signOf(side) * speed * reach * seconds };
}

/**
 * The segment's curve with this side's handle at another speed and as long in time as it is. One without a
 * reach comes out (`comingReach`), and one that would end higher than `highest` from its key is shorter, down to
 * `leastReach`. For a curve that has `handles`.
 */
export function turned(at: SideHandle, speed: number, highest = Infinity): KeyEase {
  const own = at.reach < leastReach ? comingReach(at.handles ?? OFF, at.side) : at.reach;
  const rise = Math.abs(speed) * at.seconds;
  const long = rise * own > highest ? Math.max(leastReach, highest / rise) : own;
  // A level handle is the same on any change, so the other one needn't lose its shape between equal keys.
  return withSide(speed === 0 ? readBy(at) : at, handleAtSpeed(at, long, speed));
}

/**
 * The segment's curve with this side's handle out, at the speed the curve has there. The other one
 * keeps its shape.
 */
export function withOwnSide(at: SideHandle): KeyEase {
  const read = readBy(at);
  const { side, change, handles = OFF } = read;
  // Over a segment one second long, so the speed is the slope.
  return turned({ ...read, seconds: 1 }, handleSlope(handles, side, change));
}
