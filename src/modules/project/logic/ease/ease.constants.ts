/** The narrowest part of a `curve`: it needs some width to be solved. Small, so cuts stay exact. */
export const MIN_PART = 0.000001;
/** The most parts a `curve` has, so a project stays small. */
export const MAX_PARTS = 16;
/** Under this much of the move, one bezier is too flat to scale its handles back to 0..1. */
export const FLAT_CHANGE = 0.0001;
/** A curve with a height outside these is tall: it keeps its size when its keys' change is another. */
export const TALL_BELOW = -1;
/** See `TALL_BELOW`. Every preset fits between the two. */
export const TALL_ABOVE = 2;
/**
 * The tallest a `curve` may be when a value that isn't a number changes next to it: such a value has
 * no change to measure its size by, and the shape would throw it far away.
 */
export const MAX_HEIGHT = 1 / FLAT_CHANGE;
/** Under this much of the move, a half has no height left to scale its parts by, only rounding. */
export const ZERO_CHANGE = 1e-9;
/** Rounding a cut may leave a handle this far past the rule that time never goes back. */
export const HANDLE_SLACK = 1e-9;
/** So a jump of `steps` falls on its own time in spite of rounding. */
export const STEP_SLACK = 1e-9;
/** Halvings that solve a bezier when reading it, which happens on every frame. */
export const READ_STEPS = 24;
/** Halvings when cutting one: with fewer, a curve that is vertical in the middle ends up off. */
export const CUT_STEPS = 50;
