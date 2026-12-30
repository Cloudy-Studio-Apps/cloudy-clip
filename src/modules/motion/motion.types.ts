import type { z } from "zod";
import type { Micros } from "@/core";
import type { PropertyTree } from "@/modules/element";
import type { MixFn } from "@/modules/junction";
import type {
  Clip,
  ClipMotion,
  EdgeChannel,
  KeyEase,
  LoopChannel,
  MotionAdd,
  MotionPart,
  ProjectFormat,
  ProjectState,
  Vec2,
} from "@/modules/project";

/**
 * A way for a clip to enter, leave or keep moving: declared once with `defineMotionPreset`. It moves
 * the clip by channels (`edge`, `loop`), redraws its picture (`mix`), or both.
 */
export interface MotionPresetDefinition<O = Record<string, unknown>> {
  id: string;
  name: string;
  /** The filter it is under. */
  category: "move" | "mask" | "effect" | (string & {});
  /** The parts it can be. One entry makes both In and Out. */
  parts: readonly MotionPart[];
  /** Its options. */
  properties: PropertyTree;
  defaults(format: ProjectFormat): O;
  /** Length of an In or Out, or of one turn. */
  duration: Micros;
  /** The curve of its In and of its Out. Missing means the one keys start with. */
  ease?: Record<"in" | "out", KeyEase>;
  /** What an In or Out moves. */
  edge?(options: O): EdgeChannel[];
  /** What a Loop moves. */
  loop?(options: O): LoopChannel[];
  /** Redraws the picture. Progress is 0 gone, 1 there; in a loop, the share of the turn. */
  mix?: MixFn;
  /** Room around the clip's box the mix draws in, as a share of it. */
  reach?: number;
}

/** The values of `T` a change gives: one left out stays, null takes it away. */
export type Changes<T> = { [K in keyof T]?: T[K] | null };

/** A change to one part of a clip's motion. What is left out stays; null takes an optional value away. */
export interface MotionChange {
  part: MotionPart;
  /** Starts the part over with this preset's defaults, keeping only its `delay`; null removes the part. */
  preset?: string | null;
  /** This or `delay` makes a piece of a cut In or Out whole again, as a new preset does. */
  duration?: Micros;
  delay?: Micros;
  /** In and Out. */
  ease?: KeyEase;
  /** Some of the preset's options. */
  options?: Record<string, unknown>;
  /** In and Out: some of what is mixed in, or null for nothing. */
  add?: Changes<MotionAdd> | null;
  /** In and Out. */
  blur?: number | null;
  /** In and Out. */
  origin?: Vec2 | null;
  /** Loop. */
  rest?: Micros | null;
  /** Loop. */
  times?: number | null;
}

/** An order for clips to start one after another. */
export type StaggerOrder = "forward" | "backward" | "middle" | "random";

/** Why a field kept its keys: they repeat outside the time asked for, or a curve over its edge can't be cut. */
export type KeptReason = "repeats" | "curve";

/** The motion module's API. */
export interface MotionApi {
  /** Every preset, or only those of a part, in contribution order. */
  list(part?: MotionPart): readonly MotionPresetDefinition[];
  /** The preset with this id. */
  find(id: string): MotionPresetDefinition | undefined;
  /** The schema of some of a preset's options. */
  optionsSchema(preset: MotionPresetDefinition): z.ZodObject;
  /** Whether a clip can have motion: it is on a video track and takes `transform` and `composite`. */
  supported(state: ProjectState, clip: Clip): boolean;
  /**
   * The clip's motion with a change made, as `motion.set` would store it, or undefined for none.
   * Nothing is saved: a slider passes it to the preview as live `motion` (`{}` for none). Throws the command's failures (`motion.*`).
   */
  changed(state: ProjectState, clip: Clip, change: MotionChange): ClipMotion | undefined;
}
