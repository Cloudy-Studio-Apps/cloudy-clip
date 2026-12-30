import type { ComponentType } from "react";
import type { z } from "zod";
import type { StoreApi } from "zustand/vanilla";
import type { Micros } from "@/core";
import type { KeyRef } from "@/modules/animation";
import type { ElementApi, PropertyTree } from "@/modules/element";
import type { FontsApi } from "@/modules/fonts";
import type { PropsLive } from "@/modules/inspector";
import type { MixFn } from "@/modules/junction";
import type { MediaApi } from "@/modules/media";
import type { PreviewApi } from "@/modules/preview";
import type {
  Clip,
  ClipFit,
  ClipId,
  ClipMotion,
  ClipTransform,
  EdgeBlock,
  EdgeChannel,
  KeyEase,
  LoopBlock,
  LoopChannel,
  MotionAdd,
  MotionPart,
  PictureSize,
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
  /**
   * The moment its still picture shows over the clip at rest, by part, as a share of its length or turn.
   * Missing means faded steps toward the rest.
   */
  still?: Partial<Record<MotionPart, number>>;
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

/** The presets of one kernel, and what a change with them makes of a clip. */
export interface MotionPresets {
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

/** The motion module's API. */
export interface MotionApi extends MotionPresets {
  /** What the Animation tab shows. Read with `useStore(view, selector)`. */
  readonly view: StoreApi<MotionViewState>;
  /**
   * Plays a part of some clips once in the user's preview, from just before it to where they rest (an
   * Out: just before it starts). A press, a seek, another page or the user's own play ends it, and it
   * doesn't start while the user is playing. Only for what the user did: never for an agent's edit. After a
   * change nothing plays with reduced motion; `asked` (the user pressed Play it) plays anyway.
   */
  playPart(clipIds: readonly ClipId[], part: MotionPart, asked?: boolean): void;
}

/** A block of any part. */
export type Block = EdgeBlock | LoopBlock;

/** What the Animation tab shows, per kernel and never in history. */
export interface MotionViewState {
  /** The part its settings are about. */
  part: MotionPart;
  /** The presets are open to pick one. */
  choosing: boolean;
  /** The filter of the presets, or null for all. */
  category: string | null;
  /** The order "One after another" writes. */
  order: StaggerOrder;
  /** The last picture the tab took, for all that draws the clip small. */
  picture: TakenPicture | null;
}

/** A clip's picture, and what it was taken of. */
export interface TakenPicture {
  look: Clip;
  image: HTMLCanvasElement;
  /** Its size in the clip's own px, and how that is fitted in the frame. */
  source: PictureSize;
  fit: ClipFit;
}

/** A picture just made, and its size in the clip's own px. */
export type MadePicture = Pick<TakenPicture, "image" | "source">;

/** A stretch of playback, and where the playhead is left after it. */
export interface PartRun {
  from: Micros;
  to: Micros;
  rest: Micros;
}

/** Plays a stretch once (`createPartPlayer`). */
export interface PartPlayer {
  play(run: PartRun): void;
  /** Ends what it plays, leaving the playhead where it is. Nothing when it isn't playing. */
  stop(): void;
}

/** A part of the selected clips, as the sections of the tab see it. */
export interface MotionSubject {
  part: MotionPart;
  /** The selected clips that can have motion. */
  clips: readonly Clip[];
  /** Those that have the part. */
  having: readonly Clip[];
  /** The clip whose values show: the first that has the part. */
  lead: Clip;
  block: Block;
  /** What the part is called: its preset's name, or "Mixed". */
  name: string;
  /** Whether the clips that have the part differ in a value of it. */
  mixed(read: (block: Block) => unknown): boolean;
  /** The preset, when every clip that has the part has the same one and it is there. */
  preset: MotionPresetDefinition | undefined;
}

/** What a section of the tab gets. */
export interface MotionSectionProps {
  subject: MotionSubject;
  edit: MotionEdit;
}

/** How the tab changes the part of the selected clips. */
export interface MotionEdit {
  /** Changes given as those of `motion.set`: drawn live by `input`, one command by `commit`. */
  live: PropsLive;
  /** One `motion.set` on these clips, then the part once. */
  set(change: Omit<MotionChange, "part">): void;
}

/** A section of the tab under the part's name. */
export interface MotionSection {
  id: string;
  title: string;
  /** Whether it has anything for this part; an empty one isn't drawn. */
  shows(subject: MotionSubject): boolean;
  component: ComponentType<MotionSectionProps>;
}

/** The small picture of a clip the tiles draw: transparent where it is, unturned, at its own proportions. */
export interface ClipPicture {
  image: HTMLCanvasElement;
  /** How the clip rests, without its place: turned, stretched, mirrored. */
  transform: ClipTransform;
}

/** One moment of a tile: the clip at a time of its sample, at an opacity of its own. */
export interface TileStep {
  time: Micros;
  opacity: number;
  /** Drawn as opaque as `opacity` says, whatever the movement's own is. */
  solid: boolean;
}

/** A part ready to be drawn in a tile (`tileScene`). */
export interface TileScene {
  /** What to draw `elapsed` seconds after it began to play. */
  playing(elapsed: number): TileStep[];
  still: TileStep[];
  /** The moment this share of the way through the movement or the turn, as it plays. */
  moment(share: number): TileStep;
  /** Draws steps, each over the ones before. */
  draw(ctx: CanvasRenderingContext2D, picture: ClipPicture, steps: readonly TileStep[]): void;
}

/** A field with keys where a part would play, as the keys card shows it. */
export interface KeyedField {
  path: string;
  label: string;
  /** Its keys there. */
  keys: readonly KeyRef[];
  /** Where they are, as shares of that stretch. */
  at: readonly number[];
  first: string;
  last: string;
}

/** What the question before adding a part says, and what its answers do. */
export interface KeysAsked {
  part: MotionPart;
  /** The name of what is added. */
  adding: string;
  /** The names of the clips with keys there. */
  clips: readonly string[];
  /** The names of the fields that have them. */
  fields: readonly string[];
  answer(keys: "keep" | "replace"): void;
}

/** A part on the sample clip of its tile. */
export interface PartTile {
  /** How long the sample clip is, for a movement or a turn of this length. */
  length(duration: Micros): Micros;
  /** The time of the sample clip after playing this long. */
  clock(played: Micros, block: Block): Micros;
  /** The time that is this share of the way through the movement or the turn. */
  at(share: number, duration: Micros): Micros;
  /** The faded steps of its still picture. */
  steps: readonly { at: number; opacity: number }[];
  /** A time at rest. */
  rest(duration: Micros): Micros;
}

/** What a picture is taken with. */
export interface PictureDeps {
  elements: ElementApi;
  fonts: FontsApi;
  media: MediaApi;
  preview: PreviewApi;
}

/** What the Animation tab gives the pictures and controls inside it. */
export interface MotionTabValue {
  part: MotionPart;
  /** The clip the pictures are of. */
  clip: Clip;
  picture: ClipPicture | undefined;
}
