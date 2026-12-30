// How fast what the graph draws moves, per second of the timeline: along a curve and on both sides of a key.
import { MICROS_PER_SECOND, type Micros } from "@/core";
import { reachAt, type KeyOwner } from "@/modules/animation";
import { keyProgress, timeInKeys, type KeyTrack } from "@/modules/project";
import { keyframeConfig } from "../keyframe.config";
import type { CurveSource, SideHandle } from "../keyframe.graph.types";
import type { KeySide } from "../keyframe.types";
import { graphValue } from "./progress";
import { paceAt, sideHandle, signOf } from "./slopes";

/** The track without its range when its values go round: each turn would be a jump back, with no speed. */
const unwrapped = (track: KeyTrack): KeyTrack =>
  track.wrap ? { ...track, wrap: undefined, min: undefined, max: undefined } : track;

/**
 * Whether a time, repeats folded, is between two keys less than half a frame apart. That is a jump here, as
 * the upright ends of a drawn volume are: no frame shows it move, and its speed would dwarf the others.
 */
function isJumpAt(owner: KeyOwner, track: KeyTrack, t: Micros): boolean {
  const { index } = keyProgress(track, t);
  const left = track.keys[index]!;
  const right = track.keys[index + 1];
  if (!right || right.t >= reachAt(owner, left.t).to) return false;
  return timeInKeys(track, t) >= left.t;
}

/** Whether what is right beside the key at `i` is such a jump. */
const jumpsBeside = ({ owner, track }: CurveSource, i: number, side: KeySide) =>
  isJumpAt(owner, track, track.keys[i]!.t + signOf(side) / 2);

/** One side of a key; undefined where it has no segment, and where that is a jump. */
export const speedSide = (curve: CurveSource, i: number, side: KeySide): SideHandle | undefined =>
  jumpsBeside(curve, i, side) ? undefined : sideHandle(curve.owner, curve.track, i, side);

/** How far each way from `t` a speed is measured: a small share of the part it is in, repeats folded. */
function probeAt(track: KeyTrack, t: Micros): Micros {
  const { keys } = track;
  const right = Math.min(keyProgress(track, t).index + 1, keys.length - 1);
  const left = Math.max(0, right - 1);
  return keyframeConfig.graph.slopeStep * (keys[right]!.t - keys[left]!.t);
}

/** The speed at a key time, over what of `probe` each way lies in `low..high`, where nothing jumps. */
function measured(
  owner: KeyOwner,
  track: KeyTrack,
  t: Micros,
  probe: Micros,
  low: Micros,
  high: Micros,
): number {
  const from = Math.max(t - probe, low);
  const to = Math.min(t + probe, high);
  if (to <= from) return 0;
  const before = graphValue(track, from);
  const after = graphValue(track, to);
  if (before === undefined || after === undefined) return 0;
  return ((after - before) / (to - from) / paceAt(owner, t)) * MICROS_PER_SECOND;
}

/**
 * Reads a curve's speed at key times, asked in order. It is measured between two neighbors of `moments`
 * and never across one, so a jump or a corner makes no spike; right at a key it is that side's own
 * (`sideHandle`), so the line meets the key's diamonds. The end of a stretch belongs to what comes before.
 * Undefined in a part that is a jump by its length (`isJumpAt`).
 */
export function speedReader(
  { owner, track: own }: CurveSource,
  moments: readonly Micros[],
  first: Micros,
  last: Micros,
): (t: Micros, isEnd: boolean) => number | undefined {
  const track = unwrapped(own);
  /** The speed of the key at a moment; undefined when that isn't one, or has nothing on that side. */
  const keySpeed = (moment: Micros, side: KeySide) => {
    const { index } = keyProgress(own, moment);
    return own.keys[index]!.t === moment ? sideHandle(owner, own, index, side)?.speed : undefined;
  };
  // How many moments are passed, and the stretch from there to the next one.
  let passed = 0;
  let low = first;
  let high = last;
  let probe = 0;
  let isJump = false;
  const enter = () => {
    low = passed > 0 ? moments[passed - 1]! + 1 : first;
    high = passed < moments.length ? moments[passed]! - 1 : last;
    const middle = (low + high) / 2;
    isJump = isJumpAt(owner, own, middle);
    probe = probeAt(track, middle);
  };
  enter();
  return (time, isEnd) => {
    const t = isEnd && moments.includes(time) ? time - 1 : time;
    const from = passed;
    while (passed < moments.length && moments[passed]! <= t) passed++;
    if (passed !== from) enter();
    if (isJump) return undefined;
    const ofKey =
      passed > 0 && moments[passed - 1] === t
        ? keySpeed(t, "out")
        : moments[passed] === t + 1
          ? keySpeed(t + 1, "in")
          : undefined;
    return ofKey ?? measured(owner, track, t, probe, low, high);
  };
}

/**
 * The speeds just before and just after a key: 0 where it has no other key there and nothing repeats, and
 * only the other one beside a jump by length (`isJumpAt`).
 */
export function speedsAt(curve: CurveSource, i: number): readonly number[] {
  const { owner, track: own } = curve;
  const { t } = own.keys[i]!;
  const outside = (side: KeySide) => {
    if (!(side === "in" ? own.before : own.after)) return 0;
    const track = unwrapped(own);
    const [at, low, high] = side === "in" ? [t - 1, -Infinity, t - 1] : [t + 1, t + 1, Infinity];
    return measured(owner, track, at, probeAt(track, at), low, high);
  };
  const speeds = (["in", "out"] as const)
    .filter((side) => !jumpsBeside(curve, i, side))
    .map((side) => sideHandle(owner, own, i, side)?.speed ?? outside(side));
  return speeds.length > 0 ? speeds : [0];
}
