/**
 * Kinetic module: ready-made text animations by letter, word, line or whole, several on one text.
 * @module kinetic
 */
/** Point: text animation presets; an addon declares one with `defineTextAnimation`. */
export { defineTextAnimation, textAnimationPresets } from "./kinetic.points";
/** Adds a text animation to text clips, changes one, or removes them. */
export { addAnimation, changeAnimation, removeAnimations } from "./kinetic.commands";
export type { KineticApi, TextAnimationPreset } from "./kinetic.types";
/** Module definition, loaded by the app shell. */
export { kineticModule } from "./kinetic.module";
/** Handle for `require(kineticRef)` / `useModule(kineticRef)`. */
export { kineticRef } from "./kinetic.ref";
