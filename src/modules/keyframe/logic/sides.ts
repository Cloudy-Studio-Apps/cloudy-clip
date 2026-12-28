import { clamp01, deepEqual } from "@/core";
import {
  bends,
  easeOfHandles,
  goesForward,
  projectConfig,
  segmentHandles,
  type Keyframe,
  type KeyTrack,
} from "@/modules/project";
import type { Handled } from "../keyframe.graph.types";
import { keyframeConfig } from "../keyframe.config";
import type { KeyShapes, KeySide, SideShape } from "../keyframe.types";

const { evenHandles, zeroChange } = projectConfig.ease;

/** The curve with both handles brought between the keys when time would go back. */
export function forwardBezier<E extends Handled>(ease: E): E {
  const { x1, x2 } = ease;
  // Between the keys no pair of handles sends time back.
  return goesForward(x1, x2) ? ease : { ...ease, x1: clamp01(x1), x2: clamp01(x2) };
}

/** How much the value changes on the way between two keys: 1 when it isn't a number. */
const changeOf = ({ value: from }: Keyframe, { value: to }: Keyframe) =>
  typeof from === "number" && typeof to === "number" ? to - from : 1;

/**
 * Whether the value stands still at one end of the segment from `left` to `right`: `out` is its
 * start, `in` its end. A handle with no length has no direction, so being level says nothing there.
 */
function atRest(left: Keyframe, right: Keyframe, end: KeySide): boolean {
  const { ease } = left;
  const change = changeOf(left, right);
  if (Math.abs(change) < zeroChange && ease?.kind !== "value") return true;
  const handle = segmentHandles(ease, change)?.[end];
  return handle?.v === 0 && (end === "out" ? handle.x : 1 - handle.x) > 0;
}

/** The half of the segment from the key at `left` that shows at its start (`out`) or end (`in`). */
function sideShape({ keys }: KeyTrack, left: number, end: KeySide): SideShape {
  const key = keys[left];
  // Before the first key and after the last there is no way to arrive or leave.
  if (!key || !keys[left + 1]) return "straight";
  const kind = key.ease?.kind;
  if (kind === "hold" || kind === "steps") return "hold";
  if (!bends(key)) return "straight";
  const handle = segmentHandles(key.ease, 1)?.[end];
  if (!handle) return "eased";
  const run = end === "out" ? handle.x : handle.x - 1;
  const { straight } = keyframeConfig.diamond;
  // A `value` curve's values don't change, so only a handle with no length leaves it straight.
  const off = kind === "value" ? Math.max(Math.abs(run), Math.abs(handle.v)) : handle.v - run;
  return Math.abs(off) <= straight ? "straight" : "eased";
}

/**
 * How the value arrives at the key at `i` and how it leaves it. The first and last key have only one
 * way, so both their halves take its shape. Exported for modules that draw keys.
 */
export function keyShapes(track: KeyTrack, i: number): KeyShapes {
  if (track.blend === "step") return { in: "hold", out: "hold" };
  const arrives = sideShape(track, i - 1, "in");
  const leaves = sideShape(track, i, "out");
  // A lone key is both ends, and stays straight: each side is the other's missing one.
  return {
    in: i === 0 ? leaves : arrives,
    out: i === track.keys.length - 1 ? arrives : leaves,
  };
}

/** The track with the picked keys eased on these sides, and how many segments could be eased. */
export function easeTrack(
  track: KeyTrack,
  picked: ReadonlySet<string>,
  sides: readonly KeySide[],
  amount: number,
): { track: KeyTrack; segments: number } {
  if (track.blend === "step") return { track, segments: 0 };
  const asked = (key: Keyframe, side: KeySide) => picked.has(key.id) && sides.includes(side);
  const keys = [...track.keys];
  const turned = new Set<number>();
  let segments = 0;
  track.keys.slice(0, -1).forEach((left, i) => {
    const right = track.keys[i + 1]!;
    const out = asked(left, "out");
    const into = asked(right, "in");
    if (!out && !into) return;
    // Read for a change of 1, a curve is written as a bezier. Only a `value` one needs its own change:
    // between equal values, that keeps how far its other side goes.
    const change = left.ease?.kind === "value" ? changeOf(left, right) : 1;
    const own = segmentHandles(left.ease, change);
    const replaced = !own && bends(left);
    if (replaced && !picked.has(left.id)) return;
    const old = own ?? evenHandles;
    segments += 1;
    const handles = {
      out: out ? { x: amount, v: 0 } : old.out,
      in: into ? { x: 1 - amount, v: 0 } : old.in,
    };
    // Two level handles are the same curve on any change: a bezier, which eases once values differ.
    const level = handles.out.v === 0 && handles.in.v === 0;
    const made = easeOfHandles(handles, level ? 1 : change) as Handled;
    const ease = forwardBezier(made);
    // Eased already: rounding its other handle alone is no edit.
    if (left.ease?.kind === ease.kind && deepEqual(ease, easeOfHandles(old, change))) return;
    keys[i] = { ...left, ease };
    // The handle nobody asked for can move too.
    const both = replaced || ease !== made;
    if (out || both) turned.add(i);
    if (into || both) turned.add(i + 1);
  });
  // An eased side stands still, so its handles are in line only when the other side does too.
  const inLine = (i: number) =>
    atRest(keys[i - 1]!, keys[i]!, "in") && atRest(keys[i]!, keys[i + 1]!, "out");
  for (const i of turned) {
    const { smooth, ...key } = keys[i]!;
    if (smooth && i > 0 && i < keys.length - 1 && !inLine(i)) keys[i] = key;
  }
  return { track: { ...track, keys }, segments };
}
