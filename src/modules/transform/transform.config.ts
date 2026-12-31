/** The numbers of the canvas gestures and of the transform properties' ranges, and how to find the overlay and its box. */
export const transformConfig = {
  offset: {
    /** The farthest `x` and `y` take a picture from the frame's center, either way, in output px. */
    max: 100_000,
  },
  scale: {
    /** Smallest scale of a corner drag and of the slider (the property goes down to 0), and the largest of all. */
    min: 0.01,
    max: 20,
    /** Where the slider ends, and its step. */
    slider: 4,
    step: 0.01,
  },
  box: {
    /** A picture at a smaller scale than this, by its own, its keys or its motion, has no box. */
    leastScale: 0.01,
    /** From the middle of its top side to the middle of the rotate handle, in screen px. */
    rotateGap: 23,
  },
  stretch: {
    /** Largest Width or Height either way: a side drag and the property accept the same. */
    max: 20,
    /** Where the slider ends either way, and its step. */
    slider: 4,
    step: 0.01,
    /** Closer to the pivot than this (output px), a side drag does nothing: the ratio would explode. */
    deadZone: 4,
  },
  pivot: {
    /** Farthest the pivot goes from the picture's center, as a fraction of its size. */
    max: 10,
  },
  rotation: {
    /** The farthest it turns either way, in degrees. */
    max: 3600,
    /** Where the slider ends either way, and its step, in degrees. */
    slider: 180,
    sliderStep: 1,
    /** Rotation step while Shift is held, in degrees. */
    shiftStep: 15,
    /** Degrees in a turn: a keyed rotation past its range goes on by whole turns. */
    fullTurn: 360,
  },
  opacity: {
    /** The slider's step, of 1. */
    step: 0.01,
  },
  snap: {
    /** Snap distance to the frame's center lines, in screen px. */
    screenPx: 8,
  },
  selectors: {
    /** The canvas tools' root, which covers the frame. */
    overlay: "[data-transform-overlay]",
    /** A `SelectionBox`, for `applyBox`. */
    box: "[data-selection-box]",
  },
} as const;
