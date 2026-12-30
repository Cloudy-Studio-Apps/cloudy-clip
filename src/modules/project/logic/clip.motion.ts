/** How a clip enters, leaves and loops: when each part plays, what it adds to the clip, and what a split keeps. */
import { clamp, clamp01, lerp, type Micros } from "@/core";
import { projectConfig } from "../project.config";
import { clipComposite, clipTransform } from "../project.geometry";
import { formatOf } from "../project.selectors";
import type {
  Clip,
  ClipMotion,
  EdgeBlock,
  EdgeChannel,
  Junction,
  LoopBlock,
  LoopChannel,
  MotionField,
  MotionPose,
  MotionSpan,
  PlacedLive,
  ProjectState,
} from "../project.types";
import { easeProgress, easeValue } from "./ease";
import { followedClip } from "./follow";

const ADDED = { rest: 0, join: (a: number, b: number) => a + b };
const MULTIPLIED = { rest: 1, join: (a: number, b: number) => a * b };

/** What each value is when nothing moves it, and how two movements of it join. */
const FIELDS: Record<MotionField, typeof ADDED> = {
  x: ADDED,
  y: ADDED,
  scale: MULTIPLIED,
  rotation: ADDED,
  opacity: MULTIPLIED,
};

/** In and Out: the side of a junction the clip is on when it takes the part's place, and how far away the clip is. */
const EDGES = {
  in: { side: "rightClipId", away: (progress: number) => 1 - progress },
  out: { side: "leftClipId", away: (progress: number) => progress },
} as const satisfies Record<
  "in" | "out",
  { side: keyof Junction; away: (progress: number) => number }
>;

const lengthOf = (block: EdgeBlock | undefined) => (block ? block.delay + block.duration : 0);

/**
 * When each part plays, in time from the clip's start. When In and Out don't fit in the clip with
 * their waits, both shrink in proportion. A junction isn't looked at: `motionAt` does.
 */
export function motionSpans({ duration, motion }: Pick<Clip, "duration" | "motion">): {
  in?: MotionSpan;
  out?: MotionSpan;
} {
  const enter = motion?.in;
  const leave = motion?.out;
  const shrink = Math.min(1, duration / (lengthOf(enter) + lengthOf(leave)));
  const fit = (time: Micros) => Math.round(time * shrink);
  const leaves = duration - fit(lengthOf(leave));
  return {
    // Rounding both could make them cross by a microsecond.
    ...(enter && { in: { from: fit(enter.delay), to: Math.min(fit(lengthOf(enter)), leaves) } }),
    ...(leave && { out: { from: leaves, to: duration - fit(leave.delay) } }),
  };
}

/** The In or Out playing `t` after the clip's start, and how far from rest it has the clip (1 is far away). */
function edgeAt(state: ProjectState, clip: Clip, t: Micros) {
  const spans = motionSpans(clip);
  const part =
    spans.in && t < spans.in.to ? "in" : spans.out && t >= spans.out.from ? "out" : undefined;
  if (!part) return undefined;
  const { side, away } = EDGES[part];
  // The transition already brings the clip in or takes it out.
  if (Object.values(state.junctions).some((junction) => junction[side] === clip.id)) {
    return undefined;
  }
  const block = clip.motion![part]!;
  const { from, to } = spans[part]!;
  const passed = to > from ? (t - from) / (to - from) : 1;
  return {
    block,
    away: away(easeProgress(block.ease, passed)),
    hidden: t < from || t >= to,
  };
}

/** What an In or Out makes of its value with the clip `away` from rest. */
function edgeValue({ field, away: far, by }: EdgeChannel, away: number): number {
  const left = by === undefined ? away : 1 - clamp01((1 - away) / by);
  return lerp(FIELDS[field].rest, far, left);
}

/**
 * How much of its turn a Loop has done `t` after the clip's start. Undefined while it stands still:
 * before its turns, between them and after the last.
 */
function turnAt(loop: LoopBlock, t: Micros): number | undefined {
  const { duration, delay, rest = 0, times = Infinity } = loop;
  const since = t - delay;
  const turn = Math.floor(since / (duration + rest));
  const into = since - turn * (duration + rest);
  return turn < 0 || turn >= times || into >= duration ? undefined : into / duration;
}

/** What a Loop makes of its value with `share` of the turn done; its first point while it stands still. */
function loopValue({ points }: LoopChannel, share: number | undefined): number {
  if (share === undefined) return points[0]!.value;
  const next = points.findIndex(({ at }) => at > share);
  if (next === 0) return points[0]!.value;
  const a = points.at(next === -1 ? -1 : next - 1)!;
  const b = points[next];
  return b ? easeValue(a.ease, (share - a.at) / (b.at - a.at), a.value, b.value) : a.value;
}

/**
 * What motion adds to a clip at a timeline time: its In or Out, if one plays there, and its Loop.
 * `hidden` before In starts and after Out ends. Undefined when nothing plays. The parts in `live` (an
 * unsaved edit) replace the clip's own.
 */
export function motionAt(
  state: ProjectState,
  saved: Clip,
  time: Micros,
  live?: ClipMotion,
): MotionPose | undefined {
  const clip = live ? { ...saved, motion: { ...saved.motion, ...live } } : saved;
  const { motion } = clip;
  if (!motion) return undefined;
  const t = time - clip.start;
  const edge = edgeAt(state, clip, t);
  if (!edge && !motion.loop) return undefined;

  const pose: MotionPose = { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1 };
  const add = (field: MotionField, value: number) => {
    const { min, max } = projectConfig.motion.ranges[field];
    pose[field] = FIELDS[field].join(pose[field], clamp(value, min, max));
  };
  if (edge) {
    const { channels, origin } = edge.block;
    for (const channel of channels) add(channel.field, edgeValue(channel, edge.away));
    if (origin) {
      // Taken out before the Loop joins: that one grows and turns about the clip's own pivot.
      pose.about = { ...origin, scale: pose.scale, rotation: pose.rotation };
      pose.scale = 1;
      pose.rotation = 0;
    }
  }
  if (motion.loop) {
    const share = turnAt(motion.loop, t);
    for (const channel of motion.loop.channels) add(channel.field, loopValue(channel, share));
  }
  if (edge?.hidden) {
    pose.hidden = true;
    pose.opacity = 0;
  }
  const { width, height } = formatOf(state, clip);
  pose.x *= width;
  pose.y *= height;
  return pose;
}

/**
 * The clip as its picture is placed at a timeline time: `followedClip` (its keys, `live` values and
 * its path), then the live blend and opacity, then what motion adds. The saved clip is untouched.
 */
export function placedClip(state: ProjectState, clip: Clip, time: Micros, live?: PlacedLive): Clip {
  let placed = followedClip(clip, time, state.paths, live);
  // Most clips: nothing more to work out, on every frame.
  if (!live && !clip.motion) return placed;
  if (live?.composite) placed = { ...placed, composite: clipComposite(placed, live.composite) };
  const pose = motionAt(state, clip, time, live?.motion);
  if (!pose) return placed;
  const own = clipTransform(placed);
  const composite = clipComposite(placed);
  return {
    ...placed,
    transform: {
      ...own,
      x: own.x + pose.x,
      y: own.y + pose.y,
      scale: own.scale * pose.scale,
      rotation: own.rotation + pose.rotation,
      ...(pose.about && { about: pose.about }),
    },
    composite: { ...composite, opacity: composite.opacity * pose.opacity },
  };
}

/**
 * The motion each half keeps of a clip split `offset` after its start: In stays on the left, Out on
 * the right, and the right half's Loop goes on where it was, the turns it counts included. A half
 * with nothing left has none.
 */
export function splitMotion(
  { in: enter, out: leave, loop }: ClipMotion,
  offset: Micros,
): { left?: ClipMotion; right?: ClipMotion } {
  return {
    ...((enter || loop) && { left: { ...(enter && { in: enter }), ...(loop && { loop }) } }),
    ...((leave || loop) && {
      right: {
        ...(leave && { out: leave }),
        ...(loop && { loop: { ...loop, delay: loop.delay - offset } }),
      },
    }),
  };
}
