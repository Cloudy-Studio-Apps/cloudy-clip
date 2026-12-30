// Types of what plots keys: the Curves view (scales, curves, handles) and the motion path.
import type { Micros } from "@/core";
import type { KeyOwner, KeyRef } from "@/modules/animation";
import type { EasePresetId, KeyEase, KeyTrack, SegmentHandles } from "@/modules/project";
import type { MenuPoint } from "@/ui";
import type { KeySide, KeySpan } from "./keyframe.types";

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
  /** The row's name (`rowId`), as `view.pinned` and `view.primary` keep it. */
  id: string;
  owner: KeyOwner;
  path: string;
  track: KeyTrack;
  /** The row's place in the list, which gives its color (`rowSlots`, `curveColor`). */
  slot: number;
  primary: boolean;
}

/** A curve ready to draw. */
export interface ShownCurve extends CurveSource {
  scale: ValueScale;
}

/** Which part of a curve to draw or measure: all that is in view when nothing is said. */
export interface CurvePart {
  /** Only inside this stretch of the timeline. */
  span?: KeySpan;
  /** Only from here to there on the plane, in px. */
  left?: number;
  right?: number;
  /** The curve's `keyMoments` there or in more of it, when they are known. */
  moments?: readonly Micros[];
}

/** What the graph's drawing and pointer read, kept current without re-attaching listeners. */
export interface GraphState {
  sources: readonly CurveSource[];
  selected: ReadonlySet<string>;
  /** Where the pointer is over the graph with no button down, on screen. */
  pointer?: MenuPoint;
  /** Id of the spot under the pointer, as of the last look. With a button down it stays the pressed one. */
  hovered?: string;
  /** A drag in progress: the sources as it shows them, and the scales it began with. */
  preview?: { sources: readonly CurveSource[]; frozen: ReadonlyMap<string, ValueScale> };
}

/** A sample of a curve: a time, in the unit it was sampled in, and what the graph draws there. */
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

/** One side of a key: its segment, its handle and how fast the value moves there. */
export interface SideHandle {
  side: KeySide;
  /** Index of the key whose ease holds this handle: the key itself for `out`, the one before for `in`. */
  left: number;
  /** Length of the segment on the timeline, in seconds, and how much its value changes. */
  seconds: number;
  change: number;
  /** The segment's curve; undefined is linear. */
  ease?: KeyEase;
  /** Both handles of the segment; undefined for a curve without them (hold, named, spring, steps, parts). */
  handles?: SegmentHandles;
  /** How far this side's handle reaches into the segment, 0 to 1. */
  reach: number;
  /** Units per second at the key; always finite. */
  speed: number;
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
