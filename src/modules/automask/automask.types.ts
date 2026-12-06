import type { StoreApi } from "zustand/vanilla";
import type { Micros } from "@/core";
import type {
  AutoPrompt,
  AutoQuality,
  Clip,
  ClipId,
  MaskId,
  MaskShape,
  MediaAsset,
  MediaId,
  PathPoint,
} from "@/modules/project";

/** What an auto mask needs of its clip: the clip, its file and the file's picture facts. */
export interface AutoTarget {
  clip: Clip;
  media: MediaAsset;
  picture: { width: number; height: number; fps: number; duration: Micros };
  /** A still image: one frame, nothing to track. */
  still: boolean;
}

/** The auto member of a mask's shape. */
export type AutoShape = Extract<MaskShape, { kind: "auto" }>;

/** One stretch of an auto mask's range, tracked on its own; its name decides what is reused. */
export interface Segment {
  /** `seg-` and 16 hex chars of what decides it. */
  name: string;
  from: Micros;
  to: Micros;
  /** The clicked frame at `from`, tracked forwards from it; null at the range's open edge. */
  start: AutoPrompt | null;
  /** The clicked frame at `to`, tracked backwards from it; null at the range's open edge. */
  end: AutoPrompt | null;
}

/** What one auto mask needs made: its segments and the matte (or still) built from them. */
export interface Want {
  clipId: ClipId;
  maskId: MaskId;
  mediaId: MediaId;
  /** Empty for a still. */
  segments: Segment[];
  /** The cache name of the matte (`matte-…`) or, for a still, of the still file (`still-…`). */
  matte: string;
  still: boolean;
  /** The clip plays backwards: the matte's reversed copy is wanted too. */
  reversed: boolean;
  /** What the matte is made from: prompts, range, quality, refine. */
  shape: AutoShape;
}

/** A matte that was made, by its derived names, for the source span it covers. */
export interface MadeMatte {
  name: string;
  reversed?: string;
  from: Micros;
  to: Micros;
  /** One PNG (a still image) rather than a video. */
  still: boolean;
  /** The clicks it was made from, to tell which frames changed since. */
  prompts: AutoPrompt[];
}

/** How a state reads in a tag: its colour family and its words. */
export interface AutoTagInfo {
  tone: "idle" | "ready" | "busy" | "warn";
  label: string;
}

/** One step of a want in the queue: a segment to track, then its matte (or a still's one file). */
export type Work = { want: Want; name: string } & (
  { step: "segment"; index: number } | { step: "matte" } | { step: "still" }
);

/** Someone waiting for a want to be made (export). */
export interface Waiter {
  resolve(): void;
  reject(error: Error): void;
  onProgress(progress: number): void;
}

/**
 * The tracking queue of one kernel (`createAutomaskJobs`): one job at a time, segments first,
 * then the matte.
 */
export interface AutomaskJobs {
  /** What the document needs now; anything running that is no longer in it is cancelled. */
  want(wants: Want[]): void;
  /** Makes `want` if needed (export asks this way); rejects when it fails or is cancelled. */
  prepare(want: Want, onProgress: (progress: number) => void): Promise<void>;
  /** The matte made under this name (with `reversed`, also its reversed copy), if any. */
  made(matte: string, reversed: boolean): MadeMatte | undefined;
  /** Stops a mask's job, running or waiting, until its want changes (masks sharing that matte, as a split clip's halves do, stop with it); how many were stopped. */
  cancel(clipId: ClipId, maskId: MaskId): number;
  /** Starts a failed or cancelled mask again with its inputs unchanged. */
  retry(clipId: ClipId, maskId: MaskId): void;
  /** Forgets what was made (the files were deleted) and makes what's wanted again. */
  forget(): void;
  dispose(): void;
}

/** The user's own choices for auto masks. Saved with the app, never in the project. */
export interface AutomaskSettings {
  /** What runs the model: the best the computer has, the graphics card, or the processor. */
  device: "auto" | "gpu" | "cpu";
  /** The quality a new auto mask starts with. */
  defaultQuality: AutoQuality;
}

/** A stretch of a tracked mask that needs a look. */
export interface ProblemSpan {
  from: Micros;
  to: Micros;
  /** `lost`: the object left or hid; `unsure`: the model is not sure. */
  kind: "lost" | "unsure";
}

/** How sure the model was about one tracked frame. */
export interface FrameScore {
  atUs: number;
  score: number;
  iou: number;
  area: number;
}

/** Where one auto mask is in its work. */
export interface MaskJobState {
  state: "untracked" | "tracking" | "refining" | "changed" | "ready" | "failed";
  /** 0..1 of the running job. */
  progress: number;
  error?: string;
  /** The matte files made last, by cache name, for the span they cover: what the preview draws. */
  lastMatte?: MadeMatte;
  problems: ProblemSpan[];
  scores: FrameScore[];
}

/** Work state of every auto mask, by `${clipId}/${maskId}`. Never in history. */
export interface AutomaskStatus {
  masks: Record<string, MaskJobState>;
}

/** What the user is doing with auto masks right now. View state. */
export interface AutomaskUi {
  /** Picking an object on the canvas: for which clip, and which mask (null: a new one). */
  picking: { clipId: ClipId; maskId: MaskId | null } | null;
  view: "overlay" | "matte" | "cutout" | "outline";
  tool: "add" | "remove" | "box";
  /** Whether the playhead follows the tracking. */
  follow: boolean;
  /** The mask the Convert to path dialog is open for. */
  converting: { clipId: ClipId; maskId: MaskId } | null;
  /** The latest frame of a running track, by `${clipId}/${maskId}`. */
  live: Record<string, { at: Micros; png: string }>;
}

/** Where to get the mask picture of one frame: a key that changes with the picture, and how to load it. */
export interface FrameSource {
  key: string;
  /** The model's mask for the frame, and the clicks on it (null on a tracked frame). */
  load(): Promise<{ mask: FrameMask; prompt: AutoPrompt | null }>;
}

/** The automask module's API for one kernel. */
export interface AutomaskApi {
  readonly status: StoreApi<AutomaskStatus>;
  readonly settings: StoreApi<AutomaskSettings>;
  readonly ui: StoreApi<AutomaskUi>;
  /** The native side, for the module's own UI and followers. */
  readonly service: AutomaskService;
  /** The tracking queue. */
  readonly jobs: AutomaskJobs;
}

/** A click on the picture, 0..1 of its width and height. */
export interface PointInput {
  x: number;
  y: number;
  include: boolean;
}

/** A box on the picture, 0..1. */
export interface BoxInput {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The clicks and box at one time of the source. */
export interface PromptInput {
  atUs: number;
  points: PointInput[];
  box?: BoxInput | null;
}

/** One stretch to track: from `start`, and/or back from `end`. */
export interface SegmentInput {
  name: string;
  fromUs: number;
  toUs: number;
  start?: PromptInput | null;
  end?: PromptInput | null;
}

/** The three refine sliders, each 0..100. */
export interface RefineInput {
  consistency: number;
  cleanup: number;
  edge: number;
}

/** What the computer can run the model on. */
export interface DeviceInfo {
  gpu: boolean;
  /** Why not, when `gpu` is false. */
  gpuReason: string | null;
  cores: number;
}

/** One mask picture: a PNG as base64 with the model's own scores. */
export interface FrameMask {
  width: number;
  height: number;
  png: string;
  score: number;
  iou: number;
}

/** One frame of a running track. */
export interface TrackEvent {
  atUs: number;
  png: string;
  score: number;
  iou: number;
  progress: number;
}

/** The files `makeMatte` made, by cache name. */
export interface MatteFiles {
  name: string;
  reversed: string | null;
}

/** The edge of the object in one matte frame, from the native side. */
export interface Outline {
  /** Source time of the frame. */
  atUs: number;
  /** The largest piece's closed edge, 0..1 of the picture (`[x, y]`); empty when the frame has no object. */
  points: [number, number][];
  /** Pieces of the object in the frame. */
  pieces: number;
  /** Holes in the object. */
  holes: number;
}

/** One time of a converted path: its points, relative to the picture's center (output px). */
export interface PathFrame {
  at: Micros;
  points: PathPoint[];
}

/** Native access of auto masks: one wrapper per Tauri command. */
export interface AutomaskService {
  deviceInfo(): Promise<DeviceInfo>;
  setDevice(device: AutomaskSettings["device"]): Promise<void>;
  /** One frame's mask from clicks or a box (nothing is kept). */
  frame(
    id: string,
    atUs: number,
    quality: AutoQuality,
    points: PointInput[],
    box?: BoxInput | null,
  ): Promise<FrameMask>;
  /** Tracks a segment; `onFrame` gets each frame as it's done. Rejects "Cancelled" when stopped. */
  track(
    id: string,
    segment: SegmentInput,
    quality: AutoQuality,
    onFrame: (event: TrackEvent) => void,
  ): Promise<void>;
  /** Stops a running segment by its name. */
  cancel(name: string): Promise<void>;
  /** The scores of the named tracked segments, by time. */
  scores(id: string, segments: string[]): Promise<FrameScore[]>;
  /** The tracked frame nearest `atUs`, as the model made it. */
  rawFrame(id: string, segment: string, atUs: number): Promise<FrameMask>;
  /** Refines the segments' frames into matte files over `[fromUs, toUs]`; `onProgress` is 0..1. */
  makeMatte(
    id: string,
    name: string,
    segments: string[],
    fromUs: number,
    toUs: number,
    refine: RefineInput,
    reversed: boolean,
    onProgress: (progress: number) => void,
  ): Promise<MatteFiles>;
  /** A still's matte file from one prompt; resolves to its cache name. */
  makeStill(
    id: string,
    name: string,
    prompt: PromptInput,
    quality: AutoQuality,
    refine: RefineInput,
  ): Promise<string>;
  /** One frame refined, from a tracked segment or a prompt. */
  refineFrame(
    id: string,
    segment: string | null,
    atUs: number,
    prompt: PromptInput | null,
    quality: AutoQuality,
    refine: RefineInput,
  ): Promise<FrameMask>;
  /** The outline of the object in every frame of a made matte (its derived name) over `[fromUs, toUs]`. */
  outlines(id: string, matte: string, fromUs: number, toUs: number): Promise<Outline[]>;
  /** Lets go of the outlines `outlines` kept for its next ask (the dialog closed, the command read them). */
  forgetOutlines(): void;
  /** Bytes the tracked and matte files take on disk. */
  storage(): Promise<number>;
  /** Deletes every tracked and matte file. */
  clear(): Promise<void>;
  /** Listens for notices of the native side (the GPU fell back to the processor); returns the unlisten. */
  listenToNotices(onNotice: (message: string) => void): Promise<() => void>;
}
