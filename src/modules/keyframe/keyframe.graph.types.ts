// Types of what plots keys: the Curves view (scales, curves, handles) and the motion path.
import type { Micros } from "@/core";
import type { KeyOwner, KeyRef } from "@/modules/animation";
import type { EasePresetId, KeyEase, KeyTrack } from "@/modules/project";
import type { KeySide } from "./keyframe.types";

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
  /** Its curve's scale. */
  scale: ValueScale;
  /** Where the handle and its key sit in the plane, in px. */
  x: number;
  y: number;
  anchor: { x: number; y: number };
  /** On a smooth key, the key whose ease follows this handle and both segments around the key. */
  follow?: { owner: KeyRef; segments: SegmentPair };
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
