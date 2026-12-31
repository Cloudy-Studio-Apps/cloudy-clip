/**
 * Transform module: canvas tools to move, scale, stretch, rotate and pivot clips in the preview.
 * @module transform
 */
/** Puts clips' pictures back to fitted and centered (undoable). */
export { resetTransform } from "./transform.commands";
/** Mirrors clips' pictures by negating `scaleX` or `scaleY` and their keys (undoable). */
export { flipTransform } from "./transform.commands";
/** The `composite` shared group (blend mode, opacity), edited with `element.setProps`. */
export { compositeGroup } from "./transform.composite.group";
/** The `transform` shared group (x, y, scale, scaleX, scaleY, rotation, pivotX, pivotY), edited with `element.setProps`. */
export { transformGroup } from "./transform.group";
/** An angle in degrees and an offset in output pixels, declared as the `transform` group's are, for another group's. */
export { angleProp, offsetProp } from "./transform.props";
/**
 * Pictures on screen at the playhead, top-most first; clips on a matte track carry `matte: true`. While it
 * plays `useVisibleLayers` renders only when other pictures are shown: `useLayerMoves` moves by hand what
 * is drawn on them, and `useLayerReader` reads them at any moment (a press needs neither).
 */
export { useLayerMoves, useLayerReader, useVisibleLayers } from "./ui/layers.hook";
/**
 * A page's own picking in the frame: a screen point as a point in a frame element's output pixels, and the
 * top-most of some layers whose picture shows there, also of clips in space. `shownPoint` goes the other way,
 * for marks drawn over a clip: where a point of its flat frame shows (null behind the viewer). `slideDelta` is
 * how far a clip's `x` and `y` go for a drag on the screen.
 */
export { toFramePoint } from "./logic/frame";
export { pickLayer, shownPoint } from "./logic/picking";
export { slideDelta } from "./logic/slide";
/** The size of a clip's picture before its transform, as the canvas tools and `motion` need it. */
export { pictureSource } from "./logic/source";
/** Who takes over a plain drag of a picture on the canvas. */
export { canvasMoves } from "./transform.points";
/**
 * The box of the canvas tools for a tool of another module: `SelectionBox` with its handles, `applyBox`
 * to move it in the DOM while a drag runs, and what hands on a press on something drawn over it: to the
 * selected picture's box (`pressBox`), to one of its handles only (`pressHandle`), or to the top-most picture there (`pressPicture`).
 */
export { SelectionBox } from "./ui/SelectionBox";
export { applyBox } from "./ui/box.style";
/**
 * To put one more handle on a clip's box: where its parts show (`boxPoints`, in % of the frame), which way is
 * out at a side (`outwards`) and the CSS of an absolute element that far out (`handleStyle`).
 */
export { boxPoints, outwards } from "./logic/box";
export { handleStyle } from "./ui/box.style";
export { pressBox, pressHandle, pressPicture } from "./ui/box.press";
/**
 * Says that a tool works on the canvas while it is active, so what only informs there hides; with
 * `flatFor`, clips are drawn flat while that one is in space.
 */
export { useTakeCanvas } from "./ui/take.canvas.hook";
/** The math of the box's handles, each about a point: scale both axes, stretch one, turn. */
export { rotateTransform, scaleTransform, stretchTransform } from "./logic/gestures";
/** The numbers of the canvas gestures and of the transform properties' ranges. */
export { transformConfig } from "./transform.config";
export type {
  BoxPoints,
  BoxSide,
  CanvasMove,
  CanvasMoveStart,
  FlipAxis,
  TakeCanvasOptions,
  TransformApi,
  VisibleLayer,
} from "./transform.types";

/** Module definition, loaded by the app shell. */
export { transformModule } from "./transform.module";
/** Handle for `require(transformRef)` / `useModule(transformRef)`. */
export { transformRef } from "./transform.ref";
