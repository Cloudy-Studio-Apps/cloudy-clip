import type { Micros } from "@/core";
import type { KeyField, KeyOwner } from "@/modules/animation";
import type {
  Clip,
  ClipFit,
  ClipMotion,
  KeyEase,
  KeyTrack,
  MotionField,
  MotionPart,
  PictureSize,
  ProjectState,
} from "@/modules/project";
import type { motionConfig } from "./motion.config";

/** Why a part can't become keyframes. */
export type ConvertReason = keyof typeof motionConfig.convert.reasons;

/** What turning a part of a clip into keyframes makes of the clip. */
export interface Conversion {
  /** The tracks it writes, by path. */
  tracks: Record<string, KeyTrack>;
  /** The clip's motion without the part, the other one playing as it did; undefined when none is left. */
  motion: ClipMotion | undefined;
  /** The fields whose keys it rewrites. */
  overlaps: string[];
}

/** Turns parts into keyframes, saving nothing. */
export interface MotionConverter {
  /** Why a part the clip has can't be keyframes, told before trying; undefined when it can. */
  blocked(state: ProjectState, clip: Clip, part: MotionPart): ConvertReason | undefined;
  /**
   * The keys that play as a part these clips have, or `motion.not_convertible`, which names the clip when there are
   * several.
   */
  conversions(state: ProjectState, clips: readonly Clip[], part: MotionPart): Conversion[];
}

/** The size a clip's picture has at a moment of it, before its transform, and how it is fitted. */
export interface PictureNow {
  source: PictureSize;
  fit: ClipFit;
}

/** A number for each value motion moves. */
export type MotionValues = Record<MotionField, number>;

/** What a clip's values are at a timeline time: by its keys alone, and with the part. */
export type Goal = (time: Micros) => { own: MotionValues; moved: MotionValues };

/** A place keys can go: on the timeline and on the keys' own time. */
export interface Stop {
  time: Micros;
  key: Micros;
  /** What the field's own key has there, exactly: reading it back at a rounded time gives a little less. */
  value?: number;
}

/** A stretch that moves by one curve, in timeline or in key times. */
export interface Move {
  from: Micros;
  to: Micros;
  ease: KeyEase | undefined;
  /** Where the value jumps, turns a corner or stops at a limit on the way, as shares of it. */
  corners: readonly number[];
}

/** A move in key times, its corners as places for keys. */
export interface Curve extends Omit<Move, "corners"> {
  corners: readonly Stop[];
}

/** What the keys of one field are made from. */
export interface FieldPlan {
  clip: Clip & { motion: ClipMotion };
  part: MotionPart;
  owner: KeyOwner;
  field: KeyField;
  /** Its keys now. */
  old: KeyTrack | undefined;
  /** Other keys its value depends on: those that turn and grow the clip, when the part does it from a point. */
  beside: readonly KeyTrack[];
  moves: readonly Move[];
  course: Course;
}

/** One field's way, for the keys to follow. */
export interface Course {
  /** What the value has to be. */
  value(time: Micros): number;
  /** Whether the part leaves it as its own keys have it then. */
  rests(time: Micros): boolean;
  /** When it is seen: from here up to `to`, not included. */
  seen: { from: Micros; to: Micros };
  /** How far apart two values may be and look the same. */
  tolerance: number;
  /** Whether two values look the same. */
  same(a: number, b: number): boolean;
  /** A value as the track plays it. */
  held(value: number): number;
  toKey(time: Micros): Micros;
  /** Whether a frame is drawn right then, or half way between two (another rate's). */
  onFrame(time: Micros): boolean;
  /** The first moment of the timeline at a key time. */
  stopAt(key: Micros): Stop;
  /** What moves it between two stops: its own keys, the part. */
  curves(from: Stop, to: Stop): { own?: Curve; part?: Curve };
  /** Says that no keys play it, and stops. */
  refuse(reason: ConvertReason): never;
}

/** From one key to the next. */
export interface Piece {
  from: Stop;
  to: Stop;
  start: number;
  /** The value it arrives at; the next piece may begin at another. */
  end: number;
  ease: KeyEase | undefined;
}
