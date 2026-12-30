// Types of what plots keys: the Curves view (scales, curves, handles) and the motion path.
import type { Micros } from "@/core";
import type { KeyField, KeyOwner, KeyRef } from "@/modules/animation";
import type { EasePresetId, KeyEase, KeyTrack, SegmentHandles } from "@/modules/project";
import type { MenuPoint } from "@/ui";
import type { KeySide, KeySpan, ScreenPoint } from "./keyframe.types";

/** A curve with two handles. */
export type Handled = Extract<KeyEase, { kind: "bezier" | "value" }>;

/**
 * How far the values are zoomed and moved, over every curve's own scale. `{ factor: 1, offset: 0 }`
 * is Fit.
 */
export interface ValueZoom {
  /** How many times closer, growing from the bottom of the plane (the graph without its paddings). */
  factor: number;
  /**
   * How far up it is moved after that, as a share of the plane, so it holds when the graph changes
   * height.
   */
  offset: number;
}

/** A value written on the graph's edge, and how high it is, in px of the plane. */
export interface AxisMark {
  y: number;
  label: string;
  /** Its line is stronger: 0, in a view that shows it (`GraphView.zero`). */
  strong: boolean;
}

/** How a curve's values sit on screen: value to y and back. */
export interface ValueScale {
  toY(value: number): number;
  toValue(y: number): number;
  /** The values at the graph's bottom and top edge. */
  low: number;
  high: number;
}

/** A curve on show, before it has a scale: its track, its color slot and whether it is the primary. */
export interface CurveSource {
  /** The row's name (`rowId`), as `view.pinned` and `view.primary` keep it. */
  id: string;
  owner: KeyOwner;
  path: string;
  /** How its values show, and their range. */
  field: KeyField;
  track: KeyTrack;
  /** The row's place in the list, which gives its color (`rowSlots`, `curveColor`). */
  slot: number;
  primary: boolean;
}

/** A curve ready to draw: how it is looked at, and its scale there. */
export interface ShownCurve extends CurveSource {
  view: GraphView;
  scale: ValueScale;
}

/** What the graph draws in one view, and what dragging in it means. */
export interface GraphView {
  id: "value" | "speed";
  label: string;
  /** Its tooltip. */
  hint: string;
  /** After the field's unit: "" or "/s". */
  per: string;
  /** Keys can be dragged up and down: a key's height is its value. */
  dragsValue: boolean;
  /** 0 is always in the range, with a stronger line across. */
  zero: boolean;
  /** How its heights read, before `per`; undefined where they count keys ("key 1"). */
  shows(field: KeyField): Pick<KeyField, "display"> | undefined;
  /**
   * The curve from `from` to `to` of the timeline as runs to join: a new one starts where it jumps.
   * `moments` are its `keyMoments` there or in more of it, when they are known.
   */
  runs(
    curve: CurveSource,
    from: Micros,
    to: Micros,
    step: Micros,
    moments?: readonly Micros[],
  ): readonly (readonly Point[])[];
  /** One side of a key; undefined where it has no segment, or the view shows none there. */
  side(curve: CurveSource, i: number, side: KeySide): SideHandle | undefined;
  /** The heights a key shows at: one, or the one before it and the one after it. */
  heights(curve: CurveSource, i: number): readonly number[];
  /** The height of a side's handle; `key` is what the graph draws of its key (`graphNumber`). */
  handleAt(side: SideHandle, key: number): number;
  /** How much a side's handle rises each second: where one without a length points. */
  slope(side: SideHandle): number;
  /** The handle a pointer at this reach (0 to 1) and height asks for. */
  pulled(side: SideHandle, reach: number, height: number, key: number): SegmentHandles["out"];
  /** What the readout says of a side's handle. */
  handleSays(curve: CurveSource, side: SideHandle, key: number): string;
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
  /** Where the last press was, until the pointer moves away from it. */
  pressed?: MenuPoint;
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
  /**
   * How long the segment takes, in seconds of the timeline, at the pace of its owner's clock at the key
   * (its length there, unless a speed ramp changes the pace on the way), and how much its value changes.
   */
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

/** The things a side of a key can switch (`SIDE_SWITCHES`). */
export type SideSwitchId = "handles" | "hold";

/** Something a side of a key can have, or not. */
export interface SideSwitch {
  /** Its two names, for the pictures and the menus: "Left handle", "Right handle". */
  labels: Record<KeySide, string>;
  /** The tooltips of its two pictures. */
  hints: Record<KeySide, string>;
  /** Why a side can't have it, to say; undefined when it can. */
  blocked(side: SideHandle | undefined, at: KeySide): string | undefined;
  isOn(side: SideHandle): boolean;
  /** The segment's curve with it on, and with it off. */
  on(side: SideHandle): KeyEase;
  off(side: SideHandle): KeyEase;
}

/** What a picture of a side shows, in the box of `tiles`: `curve` and `arm` are SVG paths. */
export interface SidePicture {
  curve: string;
  key: ScreenPoint;
  arm?: string;
  knob?: ScreenPoint;
  dot?: ScreenPoint;
}

/** The pictures of a side with something on and off. Without `off` both look the same, one lit. */
export interface SidePictures {
  on: SidePicture;
  off?: SidePicture;
}

/**
 * The pictures of every switch on the left of a key. One without its own for the right is the left
 * one turned around.
 */
export type SideDrawings = Record<SideSwitchId, { in: SidePictures; out?: SidePictures }>;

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
