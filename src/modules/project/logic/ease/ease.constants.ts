/** The narrowest part of a `curve`: it needs some width to be solved. Small, so cuts stay exact. */
export const MIN_PART = 0.000001;
/** The most parts a `curve` has, so a project stays small. */
export const MAX_PARTS = 16;
/** Under this much of the move, a half changes too little to scale its handles back to 0..1. */
export const FLAT_CHANGE = 0.0001;
/** Rounding a cut may leave a handle this far past the rule that time never goes back. */
export const HANDLE_SLACK = 1e-9;
/** So a jump of `steps` falls on its own time in spite of rounding. */
export const STEP_SLACK = 1e-9;
/** Halvings that solve a bezier when reading it, which happens on every frame. */
export const READ_STEPS = 24;
/** Halvings when cutting one: with fewer, a curve that is vertical in the middle ends up off. */
export const CUT_STEPS = 50;
