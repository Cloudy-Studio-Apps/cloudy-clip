/** The curves that move a field while a part plays: the part's own, and those of the field's keys. */
import { lerp, type Micros } from "@/core";
import {
  easeProgress,
  kindOf,
  mirrorEase,
  MOTION_FIELDS,
  motionSpans,
  projectConfig,
  splitEase,
  timeInKeys,
  type Clip,
  type ClipMotion,
  type EdgeBlock,
  type EdgeChannel,
  type KeyEase,
  type KeyTrack,
  type MotionField,
  type MotionPart,
} from "@/modules/project";
import type { Curve, Move } from "../motion.convert.types";
import { motionConfig } from "../motion.config";

const { scan, halvings } = motionConfig.convert;

/** Where a curve jumps or turns a corner by itself, as shares of it. */
function cornersOf(ease: KeyEase | undefined): number[] {
  if (!ease) return [];
  const { jumps, points } = kindOf(ease);
  const all = [...(jumps?.(ease) ?? []), ...(points?.(ease) ?? []).map(({ u }) => u)];
  return all.filter((u) => u > 0 && u < 1);
}

/** Where an In's or Out's value reaches a limit or comes back from it: at rest early (`by`), or out of its range. */
function limitsOf({ field, away: far, by }: EdgeChannel, { ease }: EdgeBlock, part: "in" | "out") {
  const { min, max } = projectConfig.motion.ranges[field];
  const side = (value: number, low: number, high: number) =>
    value <= low ? 0 : value >= high ? 1 : 2;
  const stateAt = (u: number) => {
    const progress = easeProgress(ease, u);
    const there = part === "in" ? progress : 1 - progress;
    if (by !== undefined) return side(there / by, 0, 1);
    return side(lerp(far, MOTION_FIELDS[field].rest, there), min, max);
  };
  const found: number[] = [];
  for (let i = 1; i <= scan; i++) {
    let [low, high] = [(i - 1) / scan, i / scan];
    const before = stateAt(low);
    if (stateAt(high) === before) continue;
    for (let n = 0; n < halvings; n++) {
      const middle = (low + high) / 2;
      if (stateAt(middle) === before) low = middle;
      else high = middle;
    }
    found.push(high);
  }
  return found.filter((u) => u < 1);
}

/** When and how a part moves a field, in timeline times, in order. */
export function movesOf(
  clip: Clip & { motion: ClipMotion },
  part: MotionPart,
  field: MotionField,
): Move[] {
  const { start, duration, motion } = clip;
  if (part !== "loop") {
    const block = motion[part]!;
    const { from, to } = motionSpans(clip)[part]!;
    const channel = block.channels.find((one) => one.field === field);
    const corners = [
      ...cornersOf(block.ease),
      ...(channel ? limitsOf(channel, block, part) : []),
    ].sort((a, b) => a - b);
    return [{ from: start + from, to: start + to, ease: block.ease, corners }];
  }
  const { delay, duration: length, rest = 0, times = Infinity, channels } = motion.loop!;
  const points = channels.find((one) => one.field === field)?.points ?? [];
  const period = length + rest;
  const first = Math.max(0, Math.floor(-delay / period));
  const last = Math.min(times, Math.ceil((duration - delay) / period));
  const moves: Move[] = [];
  for (let turn = first; turn < last; turn++) {
    const at = (share: number) =>
      start + delay + turn * period + Math.ceil(share * length - projectConfig.keys.jumpSlack);
    points.forEach(({ at: share, ease }, i) => {
      const to = at(points[i + 1]?.at ?? 1);
      // Past its last point it stands still until the turn ends.
      const curve = points[i + 1] ? ease : undefined;
      if (to > at(share))
        moves.push({ from: at(share), to, ease: curve, corners: cornersOf(curve) });
    });
  }
  return moves;
}

/** The curve of a track between two of its own times, repeats included; undefined where it stands still outside its keys. */
export function ownCurve(track: KeyTrack, low: Micros, high: Micros): Move | undefined {
  const middle = Math.floor((low + high) / 2);
  const inside = timeInKeys(track, middle);
  const i = track.keys.filter((key) => key.t <= inside).length - 1;
  const [left, right] = [track.keys[i], track.keys[i + 1]];
  if (!left || !right) return undefined;
  // On the way back of a ping-pong time runs backwards.
  const back = timeInKeys(track, middle + 1) < inside;
  const ease = back ? mirrorEase(left.ease) : left.ease;
  const from = back ? middle + inside - right.t : middle - inside + left.t;
  return { from, to: from + right.t - left.t, ease, corners: cornersOf(ease) };
}

/** The part of a curve between two of its key times, or none when it can't be cut there. */
export function cutOf(
  { from, to, ease }: Curve,
  low: Micros,
  high: Micros,
): { ease: KeyEase | undefined }[] {
  // A lap begins 1 µs late, and a clip's last key is 1 µs early.
  const { spanEdge } = projectConfig.keys;
  if ((low <= from + spanEdge && high >= to - spanEdge) || !ease) return [{ ease }];
  if (kindOf(ease).uncuttable) return [];
  const [start, end] = [(low - from) / (to - from), (high - from) / (to - from)];
  const tail = start > 0 ? splitEase(ease, start)[1] : ease;
  return [{ ease: end < 1 ? splitEase(tail, (end - start) / (1 - start))[0] : tail }];
}
