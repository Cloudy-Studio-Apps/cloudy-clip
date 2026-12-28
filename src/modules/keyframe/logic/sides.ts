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

/** The curve with both handles brought between the keys when time would go back. */
export function forwardBezier<E extends Handled>(ease: E): E {
  const { x1, x2 } = ease;
  // Between the keys no pair of handles sends time back.
  return goesForward(x1, x2) ? ease : { ...ease, x1: clamp01(x1), x2: clamp01(x2) };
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
    const change = left.ease?.kind === "value" ? Number(right.value) - Number(left.value) : 1;
    const replace = picked.has(left.id) || !bends(left);
    const old =
      segmentHandles(left.ease, change) ?? (replace ? projectConfig.ease.evenHandles : undefined);
    if (!old) return;
    segments += 1;
    const handles = {
      out: out ? { x: amount, v: 0 } : old.out,
      in: into ? { x: 1 - amount, v: 0 } : old.in,
    };
    // Two level handles are the same curve on any change: a bezier, which eases once values differ.
    const level = handles.out.v === 0 && handles.in.v === 0;
    const ease = forwardBezier(easeOfHandles(handles, level ? 1 : change) as Handled);
    // Eased already: rounding its other handle alone is no edit.
    if (left.ease?.kind === ease.kind && deepEqual(ease, easeOfHandles(old, change))) return;
    keys[i] = { ...left, ease };
    if (out) turned.add(i);
    if (into) turned.add(i + 1);
  });
  // A level handle is in line only with another level one.
  const inLine = (i: number) =>
    segmentHandles(keys[i - 1]!.ease, 1)?.in.v === 0 &&
    segmentHandles(keys[i]!.ease, 1)?.out.v === 0;
  for (const i of turned) {
    const { smooth, ...key } = keys[i]!;
    if (smooth && i > 0 && i < keys.length - 1 && !inLine(i)) keys[i] = key;
  }
  return { track: { ...track, keys }, segments };
}
