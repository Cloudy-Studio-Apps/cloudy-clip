// Types of what plots keys: the Curves view (scales, curves, drags of keys and handles) and the motion path.
import type { Micros } from "@/core";
import type { KeyOwner, KeyRef } from "@/modules/animation";
import type { EasePresetId, KeyEase, KeyTrack } from "@/modules/project";
import type { KeySide, KeySnap, MovedKey } from "./keyframe.types";

/** A cubic bezier ease: the shape the curve handles edit. */
export type Bezier = Extract<KeyEase, { kind: "bezier" }>;

/** A curve with two handles. */
export type Handled = Extract<KeyEase, { kind: "bezier" | "value" }>;

/** How a curve's values sit on screen: value to y and back, over the range the curve covers. */
export interface ValueScale {
  toY(value: number): number;
  toValue(y: number): number;
  /** The least and greatest value the plane shows. */
  low: number;
  high: number;
}

/** A curve on show, before it has a scale: its track, its color slot and whether it is the primary. */
export interface CurveSource {
  /** `ownerId:path`, as `view.shown` keeps it. */
  id: string;
  owner: KeyOwner;
  path: string;
  track: KeyTrack;
  /** Index into `keyframeConfig.graph.colors`. */
  slot: number;
  primary: boolean;
}

/** A curve ready to draw. */
export interface ShownCurve extends CurveSource {
  scale: ValueScale;
}

/** What `drawCurves` paints. Sizes are CSS px; the caller scales the context for the device. */
export interface CurveScene {
  curves: readonly ShownCurve[];
  pxPerSecond: number;
  scrollLeft: number;
  width: number;
  height: number;
  /** `ownerId|path|keyId` of the selected keys. */
  selection: ReadonlySet<string>;
}

/** A selected key a curve drag moves: where it starts, the limits of its time and its scale. */
export interface CurveDragKey {
  ref: KeyRef;
  moved: MovedKey;
  scale: ValueScale;
  value: number;
  min?: number;
  max?: number;
}

/** Where a curve drag stands: the time delta and the new value of each key whose value changed, by `refId`. */
export interface CurveDragState {
  delta: Micros;
  values: ReadonlyMap<string, number>;
}

/** What a drag of keys on the graph needs. */
export interface CurveDragOptions {
  event: PointerEvent;
  pxPerSecond: number;
  keys: readonly CurveDragKey[];
  /** Snapping, asked at each move; `targets` is empty while Ctrl is held. */
  snap(ctrl: boolean): KeySnap;
  /** On the next frame after the pointer moved; `undefined` when the drag is cancelled. */
  onPreview(state: CurveDragState | undefined): void;
  /** On release, when something changed. */
  onDrop(state: CurveDragState): void;
  /** On release when the pointer never left the press. */
  onClick?(): void;
}

/** What the graph's drawing and pointer read, kept current without re-attaching listeners. */
export interface GraphState {
  sources: readonly CurveSource[];
  selected: ReadonlySet<string>;
  /** A drag in progress: the sources as it shows them, and the scales it began with. */
  preview?: { sources: readonly CurveSource[]; frozen: ReadonlyMap<string, ValueScale> };
}

/** A place on a curve: a time on the owner's keys and a value. */
export interface Point {
  t: number;
  v: number;
}

/** One change of `keyframe.setEase`. */
export interface EaseChange {
  key: KeyRef;
  ease?: KeyEase | EasePresetId;
  smooth?: boolean;
}

/** A segment between two keys as its handles see it: its time span and value change, and its ease. */
export interface SegmentShape {
  /** Time from the left key to the right one (any consistent unit). */
  dt: number;
  dv: number;
  ease: KeyEase;
}

/** The segments on either side of a key: the one before it and the one after it. */
export interface SegmentPair {
  prev: SegmentShape;
  next: SegmentShape;
}

/** A handle of a selected key on screen, with what dragging it needs. */
export interface HandleSpot {
  /** The selected key the handle belongs to. */
  key: KeyRef;
  /** `in` is on the key's left (the previous key's ease), `out` on its right (its own). */
  side: KeySide;
  /** The key whose ease the handle edits. */
  owner: KeyRef;
  /** Timeline times of the owner and of the key after it. */
  start: Micros;
  end: Micros;
  /** Value of the owner, and the value change to the next key. */
  from: number;
  dv: number;
  /** The ease being edited, always a bezier. */
  ease: KeyEase;
  /** Where the handle and its key sit in the plane, in px. */
  x: number;
  y: number;
  anchor: { x: number; y: number };
  /** On a smooth key, the key whose ease follows this handle and both segments around the key. */
  follow?: { owner: KeyRef; segments: SegmentPair };
}

/** The eases a handle drag sets, by the `ownerId|path|keyId` of the key that owns each. */
export type HandleState = ReadonlyMap<string, KeyEase>;

/** What a drag of a handle needs. */
export interface HandleDragOptions {
  event: PointerEvent;
  /** The eases for a pointer moved by this much from the press, in px. */
  resolve(dx: number, dy: number): HandleState;
  /** On the next frame after the pointer moved; `undefined` when the drag is cancelled. */
  onPreview(state: HandleState | undefined): void;
  /** On release, when the pointer moved. */
  onDrop(state: HandleState): void;
}

/** A place in the frame, in output pixels. */
export interface FramePoint {
  x: number;
  y: number;
}

/** A clip's position over time: sampled points, and where each key time sits with its keys. */
export interface MotionPathShape {
  points: FramePoint[];
  /** One per distinct key time of `transform.x` and `transform.y`: the keys there and the position. */
  keys: { ref: KeyRef[]; at: FramePoint }[];
}

/** What a drag of a path diamond needs. */
export interface MotionDragOptions {
  event: PointerEvent;
  /** The element the overlay fills; output pixels are found from its box. */
  frame: HTMLElement;
  /** The frame size in output pixels. */
  size: { width: number; height: number };
  /** The diamond that moves, and where it starts. */
  diamond: HTMLElement;
  at: FramePoint;
  /** The axes with a key here; the diamond moves only along those, as the keys will. */
  axes: { x: boolean; y: boolean };
  /** On release with the move in output pixels (never 0, 0). */
  onDrop(delta: FramePoint): void;
}
