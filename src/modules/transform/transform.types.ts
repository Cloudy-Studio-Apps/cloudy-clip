import type { StoreApi } from "zustand/vanilla";
import type { CommandBus } from "@/core";
import type { PreviewApi } from "@/modules/preview";
import type {
  ClipFit,
  ClipId,
  ClipTransform,
  FollowShift,
  PictureSize,
  ProjectFormat,
} from "@/modules/project";

/** The transform module's API: lets another canvas tool take the selection box's place. */
export interface TransformApi {
  /** Hides the selection box for `owner` while `hidden` is true; it shows again when no owner hides it. */
  hideBox(owner: string, hidden: boolean): void;
  /** Who hides the box now (the overlay draws no box while any owner does; pictures still take presses). */
  readonly boxHidden: StoreApi<{ owners: readonly string[] }>;
}

/** A point in output pixels (the project's frame). */
export interface FramePoint {
  x: number;
  y: number;
}

/** The size and position of the frame on screen (e.g. `getBoundingClientRect()`). */
export type ScreenRect = Pick<DOMRect, "left" | "top" | "width" | "height">;

/** A video clip whose picture is on screen at the playhead. */
export interface VisibleLayer {
  clipId: ClipId;
  /** Pixel size of its source picture (for text, its measured box in output pixels). */
  source: PictureSize;
  /** Fitted in the frame (media) or kept at natural size (text). */
  fit: ClipFit;
  /** The transform drawn now: the live `transform` patch, if any, over the saved one. */
  transform: ClipTransform;
  /** The transform fields its element supports (without its `except` fields). */
  fields: ReadonlySet<TransformField>;
  /** What its motion path adds to `transform` now (a follower), else undefined. */
  shift?: FollowShift;
  /** Its track is used as a matte: not picked by a click on the canvas, but boxed when selected. */
  matte?: true;
}

/** Which way `transform.flip` mirrors: left to right (`scaleX`) or upside down (`scaleY`). */
export type FlipAxis = "horizontal" | "vertical";

/** One field of a clip's stored transform (`about` is motion's, never stored). */
export type TransformField = Exclude<keyof ClipTransform, "about">;

/**
 * What a canvas drag does: move the picture, scale it from a corner, stretch one axis from a side,
 * rotate it, or move its pivot.
 */
export type TransformGestureMode = "move" | "scale" | "rotate" | "stretchX" | "stretchY" | "pivot";

/** A handle of a box by where it is on it: `l`, `r`, `t` and `b` its sides, two of them a corner. */
export type BoxSide = "l" | "r" | "t" | "b" | "lt" | "rt" | "lb" | "rb";

/** Who takes over a plain drag of a picture on the canvas (a clip on a path). The first that returns true has it. */
export interface CanvasMove {
  id: string;
  start(drag: CanvasMoveStart): boolean;
}

/** The press that starts a move of a clip's picture. */
export interface CanvasMoveStart {
  clipId: ClipId;
  down: PointerEvent;
  /** An element that covers the frame exactly. */
  frame: HTMLElement;
  format: ProjectFormat;
  /**
   * Draws the picture with this transform, and its box around it, without changing the project. Null
   * goes back to the saved picture and leaves the box where it is, for the command to move it.
   */
  show(transform: ClipTransform | null): void;
}

/** Everything a canvas drag needs, captured when it starts. */
export interface TransformGestureOptions {
  mode: TransformGestureMode;
  clipId: ClipId;
  start: ClipTransform;
  source: PictureSize;
  fit: ClipFit;
  /** The fields the clip's element supports; the others stay at `start`. */
  fields: ReadonlySet<TransformField>;
  /** What the clip's motion path adds to `start`: taken off again before committing. */
  shift?: FollowShift;
  format: ProjectFormat;
  /** The overlay, which covers the frame exactly. */
  frame: HTMLElement;
  /** The selection box, moved directly while dragging. */
  box: HTMLElement | null;
  /** Center guide lines, shown while the move snaps to them. */
  guides: { vertical: HTMLElement | null; horizontal: HTMLElement | null };
  down: PointerEvent;
  preview: PreviewApi;
  bus: CommandBus;
}

declare module "@/core" {
  interface CommandInputs {
    "transform.reset": { clipIds: string[] };
    "transform.flip": { clipIds: string[]; axis: FlipAxis };
  }
}
