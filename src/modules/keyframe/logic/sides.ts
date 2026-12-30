import { deepEqual } from "@/core";
import type { KeyOwner } from "@/modules/animation";
import {
  bends,
  cornerOf,
  easeOfHandles,
  projectConfig,
  segmentHandles,
  type Keyframe,
  type KeyTrack,
} from "@/modules/project";
import { keyframeConfig } from "../keyframe.config";
import type { KeyShapes, KeySide, SideShape } from "../keyframe.types";
import { forwardBezier, handledEase } from "./shaping";
import { changeOf, readingChange } from "./slopes";
import { settleSmooth } from "./smooth";

const { evenHandles } = projectConfig.ease;

/** The half of the segment from the key at `left` that shows at its start (`out`) or end (`in`). */
function sideShape({ keys }: KeyTrack, left: number, end: KeySide): SideShape {
  const key = keys[left];
  // Before the first key and after the last there is no way to arrive or leave.
  if (!key || !keys[left + 1]) return "straight";
  const kind = key.ease?.kind;
  const corner = cornerOf(key.ease);
  // One that jumps at once leaves the key without waiting there.
  if (corner !== undefined) return end === "in" || corner > 0 ? "hold" : "straight";
  if (kind === "steps") return "hold";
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
  owner: KeyOwner,
  track: KeyTrack,
  picked: ReadonlySet<string>,
  sides: readonly KeySide[],
  amount: number,
): { track: KeyTrack; segments: number } {
  if (track.blend === "step") return { track, segments: 0 };
  const asked = (key: Keyframe, side: KeySide) => picked.has(key.id) && sides.includes(side);
  const keys = [...track.keys];
  let segments = 0;
  track.keys.slice(0, -1).forEach((left, i) => {
    const right = track.keys[i + 1]!;
    const out = asked(left, "out");
    const into = asked(right, "in");
    if (!out && !into) return;
    const change = readingChange(left.ease, changeOf(track, i));
    const own = segmentHandles(left.ease, change);
    const replaced = !own && bends(left);
    if (replaced && !picked.has(left.id)) return;
    const old = own ?? evenHandles;
    segments += 1;
    const handles = {
      out: out ? { x: amount, v: 0 } : old.out,
      in: into ? { x: 1 - amount, v: 0 } : old.in,
    };
    const ease = forwardBezier(handledEase(handles, change));
    // Eased already: rounding its other handle alone is no edit.
    if (left.ease?.kind === ease.kind && deepEqual(ease, easeOfHandles(old, change))) return;
    keys[i] = { ...left, ease };
  });
  return { track: settleSmooth(owner, track, { ...track, keys }), segments };
}
