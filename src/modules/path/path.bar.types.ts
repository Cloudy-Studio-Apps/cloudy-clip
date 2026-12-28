import type { Micros } from "@/core";
import type { KeyOwner } from "@/modules/animation";
import type { Clip, KeyTrack, ProjectState } from "@/modules/project";
import type { TimelineApi } from "@/modules/timeline";
import type { TripSpan } from "./path.types";

/** What a bar shows of a clip's trip. Shares are of the trip, 0 to 1. */
export interface Bar extends TripSpan {
  /** Where each lap after the first starts, as shares. */
  laps: readonly number[];
  marks: readonly BarMark[];
  /** Width of the drawing in its own units: one per point of it. */
  steps: number;
  /** The place on the path over time, as an SVG `d` `steps` wide and `bar.height` high. */
  drawing: string;
}

/** A key between the ends of a trip. */
export interface BarMark {
  id: string;
  /** When, as a share of the trip. */
  at: number;
  /** The place on the path then, 0 to 1. */
  place: number;
}

/** What a drag of a trip holds: one end, or all of it. */
export type TripGrip = "leaves" | "arrives" | "trip";

/** What a press on a bar holds: the trip, or a mark by the id of its key. */
export type BarGrip = TripGrip | { mark: string };

/** What a dragged trip snaps to, and how near (µs); without a target it goes to a whole `frame`. */
export interface BarSnap {
  candidates: readonly Micros[];
  threshold: Micros;
  frame: Micros;
}

/** One part of the follower whose bar is dragged. */
export interface BarPart {
  clip: Clip;
  owner: KeyOwner;
  /** Its Progress keys before the drag. */
  track: KeyTrack;
}

/** Where a drag of a bar has got to. */
export interface BarStep {
  /** The Progress keys of each part, in the order of the parts. */
  tracks: readonly KeyTrack[];
  /** The times being dragged: the line shows at one that is on a snap target. */
  edges: readonly Micros[];
  /** Sends the command that makes it so; null when nothing changed. */
  send: (() => Promise<unknown>) | null;
}

/** The bars and pictures of some clips while their Progress keys are changed but not saved. */
export interface BarsPreview {
  /** Paints the bars and pictures for these keys, in the order of the parts. */
  show(tracks: readonly KeyTrack[]): void;
  /**
   * Puts the bars back as the clips are in `now`; the pictures stay until `clear`, which a command's end
   * is the time for.
   */
  putBack(now: ProjectState["clips"]): void;
  clear(): void;
}

/** How `startBarDrag` follows a press on a bar. */
export interface BarDragOptions {
  event: PointerEvent;
  /** Where the bars of the parts are found, once, at the start. */
  root: Element;
  parts: readonly BarPart[];
  /** The clips as they are now: the bars go back to that, since an agent may change them meanwhile. */
  clips(): ProjectState["clips"];
  pxPerSecond: number;
  /** Times to snap to while Ctrl isn't held. */
  candidates: readonly Micros[];
  snapLine: TimelineApi["snapLine"];
  /** Where the trip or mark goes when dragged by so much. */
  step(by: Micros, candidates: readonly Micros[]): BarStep;
  /** Shows the picture of a part with these Progress keys, or as it is saved (null). */
  preview(part: BarPart, track: KeyTrack | null): void;
}
