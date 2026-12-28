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
import type { KeySide } from "../keyframe.types";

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
