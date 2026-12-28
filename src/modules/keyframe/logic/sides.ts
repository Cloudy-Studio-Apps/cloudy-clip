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
import type { Bezier } from "../keyframe.graph.types";
import type { KeySide } from "../keyframe.types";

const { evenHandles, zeroChange } = projectConfig.ease;

/** The bezier with both handles brought between the keys when time would go back. */
export function forwardBezier(bezier: Bezier): Bezier {
  const { x1, x2 } = bezier;
  // Between the keys no pair of handles sends time back.
  return goesForward(x1, x2) ? bezier : { ...bezier, x1: clamp01(x1), x2: clamp01(x2) };
}

/**
 * The handles of the segment from `left` to `right`, for a change of 1, so what they make is always
 * a bezier. A curve without handles gives those of an even move, unless it `bends` and isn't to be
 * replaced: undefined then.
 */
function unitHandles(left: Keyframe, right: Keyframe, replace: boolean) {
  const { ease } = left;
  if (ease?.kind !== "value") {
    return segmentHandles(ease, 1) ?? (replace || !bends(left) ? evenHandles : undefined);
  }
  const change = Number(right.value) - Number(left.value);
  // Between equal values a bezier has no height to keep.
  const unit = (v: number) => (Math.abs(change) > zeroChange ? v / change : 0);
  return { out: { x: ease.x1, v: unit(ease.v1) }, in: { x: ease.x2, v: unit(ease.v2) } };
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
    const old = out || into ? unitHandles(left, right, picked.has(left.id)) : undefined;
    if (!old) return;
    segments += 1;
    const handles = {
      out: out ? { x: amount, v: 0 } : old.out,
      in: into ? { x: 1 - amount, v: 0 } : old.in,
    };
    const ease = forwardBezier(easeOfHandles(handles, 1) as Bezier);
    // Eased already: rounding its other handle alone is no edit.
    if (left.ease?.kind === "bezier" && deepEqual(ease, easeOfHandles(old, 1))) return;
    keys[i] = { ...left, ease };
    if (out) turned.add(i);
    if (into) turned.add(i + 1);
  });
  // A level handle is in line only with another level one.
  const level = (i: number) =>
    segmentHandles(keys[i - 1]!.ease, 1)?.in.v === 0 &&
    segmentHandles(keys[i]!.ease, 1)?.out.v === 0;
  for (const i of turned) {
    const { smooth, ...key } = keys[i]!;
    if (smooth && i > 0 && i < keys.length - 1 && !level(i)) keys[i] = key;
  }
  return { track: { ...track, keys }, segments };
}
