/**
 * Transition module: the `transition` junction kind and its presets (looks), applied to the cut
 * between two clips from the Transitions tab or by agents.
 * @module transition
 */
/** Point: transition presets. */
export { defineTransitionPreset, transitionPresets, variantOf } from "./transition.points";
/** The Glitch look, for a clip that glitches while it stays. */
export { glitchPreset } from "./presets/glitch";
/** A scratch canvas a mix keeps by the canvas it draws on, so nothing is made per frame. */
export { ghostCanvas } from "./presets/presets.cache";
/** Puts a transition preset on a cut, or changes the one there. */
export { applyTransition } from "./transition.commands";
export type {
  TransitionAlone,
  TransitionApi,
  TransitionPresetDefinition,
  TransitionProps,
} from "./transition.types";

/** Module definition, loaded by the app shell. */
export { transitionModule } from "./transition.module";
/** Handle for `require(transitionRef)` / `useModule(transitionRef)`. */
export { transitionRef } from "./transition.ref";
