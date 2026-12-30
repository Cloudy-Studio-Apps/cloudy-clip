import {
  contentTime,
  keyMoments,
  soundOf,
  timeOfContent,
  trackValue,
  VOLUME_DB_MAX,
  VOLUME_DB_MIN,
  rampOf,
  type Clip,
  type KeyTrack,
  bends,
} from "@/modules/project";
import { pxToTime, timeToPx } from "@/modules/timeline";
import { keyShapes } from "@/modules/keyframe";
import { soundConfig } from "../sound.config";
import type { LineKey, LinePoint } from "../sound.line.types";
import { faderDb, faderPosition, TAPER_DBS } from "./fader";

/** How far apart, in px, the points of a curved stretch are. */
const SAMPLE_PX = 8;
/** How far to each side of a key or a jump, in px, the line is read too, so a jump is upright. */
const STEP_PX = 0.01;

/** The keys of the clip's volume that sit on the clip, left to right, in px. */
export function lineKeys(clip: Clip, track: KeyTrack | undefined, pxPerSecond: number): LineKey[] {
  if (!track) return [];
  return track.keys.flatMap((key, i) => {
    const at = timeOfContent(clip, key.t) - clip.start;
    if (at < 0 || at >= clip.duration || typeof key.value !== "number") return [];
    return [
      { keyId: key.id, x: timeToPx(at, pxPerSecond), db: key.value, shapes: keyShapes(track, i) },
    ];
  });
}

/** The level on the line `x` px from the clip's left edge. */
export function levelAt(clip: Clip, track: KeyTrack | undefined, x: number, pxPerSecond: number) {
  if (!track || track.keys.length === 0) return soundOf(clip).volumeDb;
  const at = clip.start + pxToTime(x, pxPerSecond);
  const value = trackValue(track, contentTime(clip, at));
  return typeof value === "number" ? value : soundOf(clip).volumeDb;
}

/**
 * The line to draw across `width` px: the static level when there are no keys, otherwise the keys
 * and the clip's ends, with extra points along stretches that bend (an ease other than linear).
 */
export function linePoints(
  clip: Clip,
  track: KeyTrack | undefined,
  width: number,
  pxPerSecond: number,
): LinePoint[] {
  const keys = lineKeys(clip, track, pxPerSecond);
  const at = (x: number) => ({ x, db: levelAt(clip, track, x, pxPerSecond) });
  if (!track || keys.length === 0) return [at(0), at(width)];
  // A ramp bends time, so a segment between linear keys curves too.
  const curved = rampOf(clip) !== undefined || track.keys.some(bends);
  const [first, last] = [clip.start, clip.start + clip.duration].map((t) => contentTime(clip, t));
  const moments = keyMoments(track, first!, last!).map((t) =>
    timeToPx(timeOfContent(clip, t) - clip.start, pxPerSecond),
  );
  return lineXs(keys, 0, width, curved, moments).map(at);
}

/**
 * `moments`, in order, without those that can't be told apart: one nearer than `jumpGapPx` to the last one
 * kept and to the next is left out. So the last of a group stays, and a jump right after a key is
 * upright too.
 */
function apart(moments: readonly number[]): number[] {
  const { jumpGapPx } = soundConfig.line;
  let last = -Infinity;
  return moments.filter((x, i) => {
    const next = moments[i + 1] ?? Infinity;
    const keep = x - last >= jumpGapPx || next - x >= jumpGapPx;
    if (keep) last = x;
    return keep;
  });
}

/**
 * Where to read a line drawn from `from` to `to` px: its ends, each key, just before and just after each
 * key and each of the `moments` where it may jump (`apart`), where a straight stretch between keys crosses
 * a taper breakpoint (the drawn line kinks there), and every few px when it `bends`. Both sides of a jump
 * are read, not the jump: a time read back from px can be 1 µs off. In order, inside `from`..`to`.
 */
export function lineXs(
  keys: readonly LinePoint[],
  from: number,
  to: number,
  bends: boolean,
  moments: readonly number[],
): number[] {
  const own = keys.map((key) => key.x);
  const xs = new Set<number>([from, to, ...own]);
  for (const x of [...own, ...apart(moments)]) xs.add(x - STEP_PX).add(x + STEP_PX);
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1]!;
    const b = keys[i]!;
    for (const db of TAPER_DBS) {
      if ((db - a.db) * (db - b.db) < 0) xs.add(a.x + ((db - a.db) / (b.db - a.db)) * (b.x - a.x));
    }
  }
  if (bends) for (let x = from + SAMPLE_PX; x < to; x += SAMPLE_PX) xs.add(x);
  return [...xs].filter((x) => x >= from && x <= to).sort((a, b) => a - b);
}

/** Where a level sits in the line's box, as a percentage of its height from the top. */
export function levelTop(db: number): number {
  return (1 - faderPosition(db)) * 100;
}

/** The `points` of an SVG polyline: x in px, y in 0 to 100 (the box's height). */
export function polylineOf(points: readonly LinePoint[]): string {
  return points.map((p) => `${p.x.toFixed(2)},${levelTop(p.db).toFixed(2)}`).join(" ");
}

/**
 * A point moved by the pointer's travel (`dx`, `dy` in px) in a box `height` px tall and a clip
 * `width` px wide: it stays on the clip, and its level within the volume range (a tenth of a dB).
 */
export function draggedPoint(
  from: LinePoint,
  dx: number,
  dy: number,
  height: number,
  width: number,
): LinePoint {
  const x = Math.min(Math.max(from.x + dx, 0), Math.max(0, width - 1));
  const position = Math.min(1, Math.max(0, faderPosition(from.db) - dy / Math.max(1, height)));
  return { x, db: Math.min(VOLUME_DB_MAX, Math.max(VOLUME_DB_MIN, faderDb(position))) };
}

/** The line with the point at `from` put at `to`, as a drag shows it before anything is written. */
export function movedLine(
  points: readonly LinePoint[],
  from: LinePoint,
  to: LinePoint,
): LinePoint[] {
  return [
    ...points.filter(({ x }) => ![from.x - STEP_PX, from.x, from.x + STEP_PX].includes(x)),
    { x: to.x, db: to.db },
  ].sort((a, b) => a.x - b.x);
}
