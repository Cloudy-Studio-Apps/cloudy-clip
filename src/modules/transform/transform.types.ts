import type { CSSProperties } from "react";
import type { StoreApi } from "zustand/vanilla";
import type { CommandBus, Owners } from "@/core";
import type { PreviewApi } from "@/modules/preview";
import type {
  ClipFit,
  ClipId,
  ClipSpace,
  ClipTransform,
  FollowShift,
  PictureSize,
  ProjectFormat,
  SpacePlace,
} from "@/modules/project";

/** The transform module's API: lets another canvas tool take the selection box's place. */
export interface TransformApi {
  /** Hides the selection box for `owner` while `hidden` is true; it shows again when no owner hides it. */
  hideBox(owner: string, hidden: boolean): void;
  /** Who hides the box now (the overlay draws no box while any owner does; pictures still take presses). */
  readonly boxHidden: StoreApi<Owners>;
  /**
   * Says that `owner` works on the canvas while `taken` is true: a tool that draws, picks or types there,
   * or a drag of a picture. A component says it with `useTakeCanvas`. A path or a clip that is only
   * selected doesn't.
   */
  takeCanvas(owner: string, taken: boolean): void;
  /** Who works on the canvas now: what only informs over the frame (`motion`'s steps) hides while anyone does. */
  readonly canvasTaken: StoreApi<Owners>;
}

/** A point in output pixels (the project's frame). */
export interface FramePoint {
  x: number;
  y: number;
}

/** The size and position of the frame on screen (e.g. `getBoundingClientRect()`). */
export type ScreenRect = Pick<DOMRect, "left" | "top" | "width" | "height">;

/** What is added to a clip's own transform where it is drawn: by its path and by its motion. */
export interface CanvasShift extends FollowShift {
  /** The factor its motion scales it by. */
  scale: number;
}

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
  /** What its path and its motion add to `transform` now, else undefined. */
  shift?: CanvasShift;
  /** `transform` without what its motion adds, while it plays one. */
  still?: ClipTransform;
  /** Its track is used as a matte: not picked by a click on the canvas, but boxed when selected. */
  matte?: true;
  /** Where its card lands on the screen; missing on a flat clip, and while the preview draws clips flat. */
  place?: SpacePlace;
  /** Its turn, tilt and depth now, with `place`: what gives the place of the card moved somewhere else. */
  space?: ClipSpace;
}

/** What a tool asks for with the canvas (`useTakeCanvas`). */
export interface TakeCanvasOptions {
  /**
   * The clip whose own flat picture the tool shows or edits: while that clip is in space (`isInSpace`), the
   * preview draws every clip flat, also while the canvas isn't taken.
   */
  flatFor?: ClipId | undefined;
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

/** Where the parts of a box show, in % of the frame; null for one behind the viewer. */
export type BoxPoints = Record<BoxSide | "center", FramePoint | null>;

/** How a `SelectionBox` looks: its outline as an SVG `points`, and the CSS of each handle by its side or name. */
export interface BoxLook {
  outline: string;
  outlineStyle: CSSProperties;
  parts: Record<string, CSSProperties>;
}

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
  /** Where the clip's card is as the drag starts, for `slideDelta`; missing on a flat clip. */
  place?: SpacePlace;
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
  /** What the clip's path and motion add to `start`: taken off again before committing. */
  shift?: CanvasShift;
  /** `start` without what the clip's motion adds, when it plays one: what a pivot drag keeps in place. */
  still?: ClipTransform;
  /** Its turn, tilt and depth, when it isn't flat. */
  space?: ClipSpace;
  format: ProjectFormat;
  /** The overlay, which covers the frame exactly. */
  frame: HTMLElement;
  /** The selection box, moved directly while dragging. */
  box: HTMLElement | null;
  /** Center guide lines, shown while the move snaps to them. */
  guides: { vertical: HTMLElement | null; horizontal: HTMLElement | null };
  down: PointerEvent;
  preview: PreviewApi;
  /** Draws the clip with a live transform; null goes back to the saved one, once the drag is over. */
  show(transform: ClipTransform | null): void;
  bus: CommandBus;
}

declare module "@/core" {
  interface CommandInputs {
    "transform.reset": { clipIds: string[] };
    "transform.flip": { clipIds: string[]; axis: FlipAxis };
  }
}
