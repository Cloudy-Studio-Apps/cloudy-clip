/**
 * Mask module: masks on picture clips (shapes and drawn paths, feathered, combined by mode) and
 * track mattes.
 * @module mask
 */
export type {
  MaskApi,
  MaskNumbers,
  MaskPointInput,
  MaskPreset,
  MaskRowAction,
  MaskTool,
  MaskUiState,
} from "./mask.types";
/** Where other modules add buttons to the Mask tab (`maskTools`) and entries to a row's menu (`maskRowActions`). */
export { maskRowActions, maskTools } from "./mask.points";
/** Add masks to picture clips, edit them (keyed values get a key at `at`), delete and reorder them. */
export { addMask, removeMasks, reorderMask, updateMask } from "./mask.commands";
/** Edit a path mask's points (keyed on an animated path), turn a preset mask into points. */
export { convertMask, setPoints } from "./mask.points.commands";
/** Keys on a path mask's points: the six coordinates of a point, a coordinate's key path, and writing a key into an animation. */
export { keyInto, POINT_COORDS, pointPath } from "./logic/keys";
/** Show clips only where another track's picture is, or stop. */
export { setMatte } from "./mask.matte.commands";
/**
 * Where a clip's picture sits in the frame, with points carried back: `frameMapping` (frame px
 * from the frame's center), `toMask` (a frame point as a point in mask space), `toFrame` (the way back) and `invertible`
 * (false when the picture is scaled to nothing).
 */
export { frameMapping, invertible, toFrame, toMask } from "./logic/mapping";
/** Module definition, loaded by the app shell. */
export { maskModule } from "./mask.module";
/** Handle for `require(maskRef)` / `useModule(maskRef)`. */
export { maskRef } from "./mask.ref";
