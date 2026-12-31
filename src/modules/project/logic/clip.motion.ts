/** What a clip's In, Out and Loop add to it at a time, and the clip as its picture is placed. */
import { clamp, clamp01, lerp, type Micros } from "@/core";
import { projectConfig } from "../project.config";
import { clipComposite, clipTransform } from "../project.geometry";
import { formatOf } from "../project.selectors";
import type {
  Clip,
  ClipMotion,
  EdgeChannel,
  LoopBlock,
  LoopChannel,
  MotionField,
  MotionPlaying,
  MotionPose,
  PlacedLive,
  ProjectState,
} from "../project.types";
import { isJoined, motionSpans } from "./clip.motion.spans";
import { easeProgress, easeValue } from "./ease";
import { followedClip } from "./follow";
import { clipSpace } from "./space";

const ADDED = { rest: 0, join: (a: number, b: number) => a + b };
const MULTIPLIED = { rest: 1, join: (a: number, b: number) => a * b };

/** What each value is when nothing moves it, and how two movements of it join. */
export const MOTION_FIELDS: Record<MotionField, typeof ADDED> = {
  x: ADDED,
  y: ADDED,
  scale: MULTIPLIED,
  rotation: ADDED,
  opacity: MULTIPLIED,
  turn: ADDED,
  tilt: ADDED,
  depth: ADDED,
};

/** How far from rest an In or Out has the clip, by its progress (1 is far away). */
const AWAY = {
  in: (progress: number) => 1 - progress,
  out: (progress: number) => progress,
};

/** The In or Out playing `t` after the clip's start, and how far from rest it has the clip (1 is far away). */
function edgeAt(state: ProjectState, clip: Clip, t: Micros): MotionPlaying["edge"] {
  const spans = motionSpans(clip);
  const part =
    spans.in && t < spans.in.to ? "in" : spans.out && t >= spans.out.from ? "out" : undefined;
  // The transition already brings the clip in or takes it out.
  if (!part || isJoined(state, clip, part)) return undefined;
  const block = clip.motion![part]!;
  const { from, to } = spans[part]!;
  const passed = to > from ? (t - from) / (to - from) : 1;
  return {
    block,
    away: AWAY[part](easeProgress(block.ease, passed)),
    hidden: t < from || t >= to,
    passed: t - from,
  };
}

/**
 * What an edge channel makes of its value with the thing `away` from rest (0 at rest, 1 far away):
 * `rest` there, the channel's `away` here, already at rest from `by` of the way.
 */
export function edgeValue(
  channel: Pick<EdgeChannel<string>, "away" | "by">,
  rest: number,
  away: number,
): number {
  const { away: far, by } = channel;
  const left = by === undefined ? away : 1 - clamp01((1 - away) / by);
  return lerp(rest, far, left);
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

/**
 * The parts that play on a clip at a timeline time, for what redraws its picture; `motionAt` gives what they
 * move. A cut changes nothing of it. Undefined on a clip without motion.
 */
export function motionPlaying(
  state: ProjectState,
  clip: Clip,
  time: Micros,
): MotionPlaying | undefined {
  const { motion } = clip;
  if (!motion) return undefined;
  const t = motionTime(clip, time);
  const { loop } = motion;
  const share = loop && turnAt(loop, t);
  return {
    edge: edgeAt(state, clip, t),
    loop: loop && share !== undefined ? { block: loop, share } : undefined,
  };
}

/** What a loop channel makes of its value with `share` of the turn done; its first point while it stands still. */
export function loopValue(
  { points }: Pick<LoopChannel<string>, "points">,
  share: number | undefined,
): number {
  if (share === undefined) return points[0]!.value;
  const next = points.findIndex(({ at }) => at > share);
  if (next === 0) return points[0]!.value;
  const a = points.at(next === -1 ? -1 : next - 1)!;
  const b = points[next];
  return b ? easeValue(a.ease, (share - a.at) / (b.at - a.at), a.value, b.value) : a.value;
}

/** The time a clip's motion is at, from the clip's start. */
const motionTime = ({ start, motion }: Clip, time: Micros): Micros =>
  motion?.held ? 0 : time - start;

/**
 * What motion adds to a clip at a timeline time: its In or Out, if one plays there, and its Loop.
 * `hidden` before In starts and after Out ends. Undefined when nothing plays. `live` (an unsaved edit)
 * replaces the clip's whole motion.
 */
export function motionAt(
  state: ProjectState,
  saved: Clip,
  time: Micros,
  live?: ClipMotion,
): MotionPose | undefined {
  const clip = live ? { ...saved, motion: live } : saved;
  const { motion } = clip;
  if (!motion) return undefined;
  const t = motionTime(clip, time);
  const edge = edgeAt(state, clip, t);
  if (!edge && !motion.loop) return undefined;

  const pose: MotionPose = {
    x: 0,
    y: 0,
    scale: 1,
    rotation: 0,
    opacity: 1,
    turn: 0,
    tilt: 0,
    depth: 0,
  };
  const add = (field: MotionField, value: number) => {
    const { min, max } = projectConfig.motion.ranges[field];
    pose[field] = MOTION_FIELDS[field].join(pose[field], clamp(value, min, max));
  };
  if (edge) {
    const { channels, origin } = edge.block;
    for (const channel of channels)
      add(channel.field, edgeValue(channel, MOTION_FIELDS[channel.field].rest, edge.away));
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
  pose.depth *= height;
  return pose;
}

/**
 * The clip as its picture is placed at a timeline time: `followedClip` (its keys, `live` values and
 * its path), then the live blend, opacity and place in space, then what motion adds. It has no `space`
 * when nothing gives it one. Its `motion` is the live one, when there is one. The saved clip is untouched.
 */
export function placedClip(state: ProjectState, clip: Clip, time: Micros, live?: PlacedLive): Clip {
  let placed = followedClip(clip, time, state.paths, live);
  // Most clips: nothing more to work out, on every frame.
  if (!live && !clip.motion) return placed;
  if (live?.composite) placed = { ...placed, composite: clipComposite(placed, live.composite) };
  if (live?.space) placed = { ...placed, space: clipSpace(placed, live.space) };
  if (live?.motion) placed = { ...placed, motion: live.motion };
  const pose = motionAt(state, clip, time, live?.motion);
  if (!pose) return placed;
  const own = clipTransform(placed);
  const composite = clipComposite(placed);
  const space = clipSpace(placed);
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
    ...((pose.turn !== 0 || pose.tilt !== 0 || pose.depth !== 0) && {
      space: {
        turn: space.turn + pose.turn,
        tilt: space.tilt + pose.tilt,
        depth: space.depth + pose.depth,
      },
    }),
  };
}
