import type { RefObject } from "react";
import type { AutoPrompt, Clip, ClipMask, ProjectFormat } from "@/modules/project";
import type { VisibleLayer } from "@/modules/transform";
import type { AutomaskUi } from "../automask.types";

/** What the picking view draws for one frame. */
export interface PaintInput {
  format: ProjectFormat;
  /** The clip's picture on screen (its source size and transform). */
  layer: Pick<VisibleLayer, "source" | "transform">;
  view: AutomaskUi["view"];
  /** The mask's color, as hex. */
  color: string;
  /** The model's mask picture of the frame (gray), if the frame has one. */
  mask: CanvasImageSource | null;
  /** The clicks to mark on the frame, if any. */
  prompt: AutoPrompt | null;
}

/** The clip and mask the picking layer is about; `maskId` null until the first click makes the mask. */
export interface PickingSubject {
  clipId: string;
  maskId: string | null;
}

/** What a pointer gesture on the frame came to: a click or a box, in output px from the top-left. */
export type PickResult =
  | { kind: "click"; x: number; y: number; alt: boolean }
  | { kind: "box"; x: number; y: number; width: number; height: number };

/** What the picking layer's hooks need of it: the elements they update directly, and the subject. */
export interface PickingFrameArgs {
  canvas: RefObject<HTMLCanvasElement | null>;
  /** Holds the hint line (`[data-hint]`) and the Clear button (`[data-clear]`). */
  root: RefObject<HTMLElement | null>;
  clip: Clip | undefined;
  mask: ClipMask | undefined;
  /** The clip's picture on screen at the playhead; undefined when it isn't. */
  layer: VisibleLayer | undefined;
  format: ProjectFormat;
  /** Picking (the user clicks) rather than only watching a track. */
  picking: boolean;
}
