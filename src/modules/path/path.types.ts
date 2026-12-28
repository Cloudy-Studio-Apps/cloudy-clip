import type { StoreApi } from "zustand/vanilla";
import type { Micros } from "@/core";
import type { Clip, ClipId, EasePart, PathId, PathPoint, PointPart } from "@/modules/project";
import type { BoxSide } from "@/modules/transform";

export type { PointPart };

/** How a path is being drawn: freehand (one stroke, fitted into points) or with the pen. */
export type DrawMode = "freehand" | "pen";

/** What the user is doing with paths right now. View state: never in the document. */
export interface PathUiState {
  /** The bar selected on the timeline: its clip, and the path shown and edited on the canvas. */
  selected: { pathId: PathId; clipId: ClipId } | null;
  /** The mark selected on that bar: the id of its key in that clip. */
  selectedMark: string | null;
  /** The index of its point whose handles show, if any. */
  selectedPoint: number | null;
  /** Drawing a new path: how, and the clips that will follow it. Null when not drawing. */
  drawing: null | { mode: DrawMode; attach: string[] };
  /** Adding clips to a path: those picked so far, which join on Done. Null when not picking. */
  picking: null | { pathId: PathId; clipIds: ClipId[] };
}

/** The path module's API for one kernel. */
export interface PathApi {
  /** The selected bar, mark and point, and the drawing in progress. Read with `useStore(api.ui, selector)`. */
  readonly ui: StoreApi<PathUiState>;
  /**
   * Selects the bar of a clip that follows a path, and the clip with it, and opens the inspector's tab
   * with the Path section; `markId` is the key of a mark on it.
   */
  selectBar(clipId: ClipId, markId?: string | null): void;
  /** Lets go of the selected bar and mark, when something else that takes Delete is pressed. */
  letGoOfBar(): void;
}

/** How a trip starts. All of them are in `LEAVES`. */
export type LeaveId = "now" | "soft";

/** How a trip ends. All of them are in `ARRIVES`. */
export type ArriveId = "stop" | "soft" | "overshoot" | "bounce";

/** The choices read back from a trip; null is a curve made by hand. */
export interface Trip {
  leave: LeaveId | null;
  arrive: ArriveId | null;
}

/** One way to leave. */
export interface LeaveKind {
  id: LeaveId;
  label: string;
  /** The share of the trip spent speeding up. */
  up: number;
}

/** One way to arrive. */
export interface ArriveKind {
  id: ArriveId;
  label: string;
  /** The share of the way to landing spent slowing down. */
  down: number;
  /** The moment, 0 to 1, when it gets to the end of the path. */
  lands: number;
  /** What it does from there to the end of the trip. `slope` is its speed on landing, in path lengths per trip. */
  after?(slope: number, laps: number): EasePart[];
}

/** When a trip leaves and arrives, in timeline times. */
export interface TripSpan {
  leaves: Micros;
  arrives: Micros;
}

/** One trip. Clips of one track with the same trip are parts of a split clip: one follower. */
export interface Follower extends TripSpan {
  /** Its parts, in timeline order. */
  clips: readonly Clip[];
  /** Where its trip may be: from the first frame of its first part to the last frame of its last. */
  room: { from: Micros; to: Micros };
}

/** Where the delay puts a follower, given those before it. */
export interface SpacedFollower {
  follower: Follower;
  trip: TripSpan;
  /** How long it would last with room for it. */
  length: Micros;
  /** It has no room to leave when the delay says. */
  short: boolean;
  /** It leaves earlier than that, for lack of room or because it stays: the next one isn't counted from it. */
  early: boolean;
}

/** A follower that doesn't leave when its path's delay says, by its first part. */
export interface OutOfPlace {
  clipId: ClipId;
  /** Its room is the reason; otherwise it was moved by hand. */
  short: boolean;
}

/** The shapes a path can start from. */
export type ShapeId = "line" | "arc" | "circle" | "wave" | "loop";

/** A shape a path can start from, around the center of a frame whose short side is `shapes.width`. */
export interface PathShape {
  id: ShapeId;
  label: string;
  closed: boolean;
  points: readonly PathPoint[];
}

declare module "@/core" {
  interface CommandInputs {
    "path.attach": { clipIds: string[]; pathId: string };
    "path.detach": { clipIds: string[]; at?: number };
  }
}

/** What a drag on the path overlay moves and how it reports back. */
export interface PathEditOptions {
  event: PointerEvent;
  /** The overlay, which covers the frame exactly. */
  frame: HTMLElement;
  size: { width: number; height: number };
  points: PathPoint[];
  closed: boolean;
  index: number;
  part: PointPart;
  /** Redraws the overlay for points not saved yet. Default: its line, points and handles (`paintPath`). */
  paint?(points: PathPoint[]): void;
  /** Called on release with the new points, when they moved. */
  onDrop(points: PathPoint[]): void;
  /**
   * Puts the overlay back on Escape or a lost pointer. Default: draws `points`, so give it where the path
   * may have changed during the drag.
   */
  onCancel?(): void;
}

/** How far a line goes to each side, in frame px from the frame's center. */
export interface LineBounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** What a drag of a whole path does: a handle of its box resizes it, `rotate` turns it, `move` moves it. */
export type BoxGrip = BoxSide | "rotate" | "move";

/** What a drag of a whole path needs. */
export interface BoxDragOptions extends Pick<
  PathEditOptions,
  "event" | "frame" | "size" | "points" | "closed" | "onDrop"
> {
  grip: BoxGrip;
  /** Puts the overlay back, as the path is now, on Escape or a lost pointer. */
  onCancel(): void;
  /** Redraws the overlay for points not saved yet. */
  paint(points: PathPoint[]): void;
}

/** A freehand stroke being drawn: it ends on release with its points in frame space; Escape drops it. */
export interface FreehandOptions {
  event: PointerEvent;
  frame: HTMLElement;
  size: { width: number; height: number };
  /** The SVG path that shows the stroke as it is drawn. */
  line: SVGPathElement;
  onDone(stroke: { x: number; y: number }[]): void;
}

/** A pen click: adds a point to `points` (in place); dragging pulls its handles. */
export interface PenOptions {
  event: PointerEvent;
  frame: HTMLElement;
  size: { width: number; height: number };
  points: PathPoint[];
  line: SVGPathElement;
  onChange(): void;
}
