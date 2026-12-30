/** A part of a clip's motion as keys on the clip that play the same. */
import { emptyTrack, trackAt, type AnimationApi } from "@/modules/animation";
import {
  isJoined,
  MOTION_FIELDS,
  motionSpans,
  splitMotion,
  type Clip,
  type ClipMotion,
  type KeyTrack,
  type MotionField,
  type MotionPart,
  type ProjectState,
} from "@/modules/project";
import { motionConfig } from "../motion.config";
import type {
  Conversion,
  ConvertReason,
  FieldPlan,
  Goal,
  MotionConverter,
  PictureNow,
} from "../motion.convert.types";
import { aboutClip, notConvertible, requireBlock } from "../motion.guards";
import type { MotionPresets } from "../motion.types";
import { planOf, repeats, stopsOf } from "./convert.course";
import { fitted, isLevel } from "./convert.fit";
import { goalOf } from "./convert.goal";
import { repeatingTrack } from "./convert.loop";
import { changedKeys, keysOf, tidied, trimmed } from "./convert.track";

const { most, paths, samples } = motionConfig.convert;
const FIELDS = Object.keys(paths) as MotionField[];

/** The clip's motion without the part. The other of In and Out keeps the time it plays at, cut or shrunk to fit. */
function without(state: ProjectState, clip: Clip, part: MotionPart): ClipMotion | undefined {
  const whole = (motion: ClipMotion | undefined) =>
    splitMotion(state, { ...clip, motion }, clip.duration).left;
  const left: ClipMotion = { ...(part === "loop" ? clip.motion : whole(clip.motion)) };
  delete left[part];
  if (part === "loop") return Object.keys(left).length > 0 ? left : undefined;
  if (!left.in && !left.out) delete left.cut;
  return Object.keys(left).length > 0 ? whole(left) : undefined;
}

/** Whether a part changes a field at all while the clip shows. */
function moves(
  clip: Clip & { motion: ClipMotion },
  part: MotionPart,
  goal: Goal,
  field: MotionField,
) {
  if (part === "loop") {
    const { rest } = MOTION_FIELDS[field];
    return clip.motion.loop!.channels.some(
      (one) => one.field === field && one.points.some(({ value }) => value !== rest),
    );
  }
  const spans = motionSpans(clip);
  const from = part === "in" ? 0 : Math.max(0, spans.out!.from);
  const to = part === "in" ? Math.min(clip.duration, spans.in!.to) : clip.duration;
  return Array.from({ length: samples.most }, (_, i) =>
    goal(clip.start + from + Math.floor(((to - from - 1) * i) / (samples.most - 1))),
  ).some(({ own, moved }) => !isLevel(own[field], moved[field]));
}

/** The field's track with the part in it; undefined when it moves it only while the clip is hidden. */
function trackOf(plan: FieldPlan): KeyTrack | undefined {
  const { part, field, old, course } = plan;
  if (part === "loop" && !old) {
    const repeating = repeatingTrack(plan);
    if (repeating) return repeating;
  }
  const stops = stopsOf(plan);
  const [first, last] = [stops[0], stops.at(-1)];
  if (!first || !last) return undefined;
  if (stops.length > most) course.refuse("many");
  const pieces = stops.slice(1).flatMap((stop, i) => fitted(course, stops[i]!, stop));
  // A curve that goes on outside the clip ends where nothing is seen, but its shape comes from there.
  const isPast = (value: number) => Math.abs(course.held(value) - value) > course.tolerance;
  if (pieces.some(({ start, end }) => isPast(start) || isPast(end))) {
    course.refuse("range");
  }
  const outside = (side: "before" | "after") =>
    !old || repeats(old)
      ? []
      : old.keys.filter(({ t }) => (side === "before" ? t < first.key : t > last.key));
  const [before, after] = [outside("before"), outside("after")];
  const own = new Set(old?.keys.map(({ t }) => t));
  const kept = trimmed(tidied(pieces, own), {
    before: before.length > 0 || own.has(first.key),
    after: after.length > 0 || own.has(last.key),
  });
  // A key it had there stays as it was.
  const then = last.value !== undefined && course.rests(last.time) ? last.value : undefined;
  const keys = [...before, ...keysOf(course, kept, old, field.wrap, then), ...after];
  if (keys.length > most) course.refuse("many");
  return { ...emptyTrack(field), keys };
}

/** Turns parts into keyframes; `pictureOf` is a clip's picture as its values are, undefined while its size isn't known. */
export function createConverter(
  animation: AnimationApi,
  find: MotionPresets["find"],
  pictureOf: (state: ProjectState, at: Clip) => PictureNow | undefined,
  nameOf: (state: ProjectState, clip: Clip) => string,
): MotionConverter {
  const blocked = (
    state: ProjectState,
    clip: Clip,
    part: MotionPart,
  ): ConvertReason | undefined => {
    const { motion } = clip;
    const block = motion?.[part];
    if (!block) return undefined;
    if (motion.held) return "held";
    const preset = find(block.preset);
    if (!preset) return "missing";
    if (preset.mix || block.blur) return "drawn";
    return part !== "loop" && isJoined(state, clip, part) ? "joined" : undefined;
  };
  const conversion = (state: ProjectState, clip: Clip, part: MotionPart): Conversion => {
    requireBlock(clip, part);
    const moving = clip as Clip & { motion: ClipMotion };
    const reason = blocked(state, clip, part);
    if (reason) throw notConvertible(clip.id, reason);
    // A text is laid out to be measured: once for all the moments it is written the same.
    const sizes = new Map<string, PictureNow>();
    const goal = goalOf(state, moving, part, (at) => {
      const look = JSON.stringify(at.props);
      const picture = sizes.get(look) ?? pictureOf(state, at);
      if (!picture) throw notConvertible(clip.id, "size");
      sizes.set(look, picture);
      return picture;
    });
    const owner = animation.owner(state, clip.id)!;
    const tracks: Conversion["tracks"] = {};
    const overlaps: string[] = [];
    for (const name of FIELDS) {
      if (!moves(moving, part, goal, name)) continue;
      const path = paths[name];
      const field = animation.field(owner, path);
      if (!field) throw notConvertible(clip.id, "field");
      const track = trackOf(planOf(moving, part, name, owner, field, goal));
      if (!track) continue;
      const old = trackAt(owner, path);
      tracks[path] = track;
      if (old && (repeats(old) || changedKeys(old, track).length > 0)) overlaps.push(path);
    }
    return { tracks, motion: without(state, clip, part), overlaps };
  };
  return {
    blocked,
    conversions: (state, clips, part) =>
      clips.map((clip) => {
        try {
          return conversion(state, clip, part);
        } catch (error) {
          throw clips.length > 1 ? aboutClip(error, nameOf(state, clip)) : error;
        }
      }),
  };
}
