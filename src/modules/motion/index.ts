/**
 * Motion module: how clips enter, leave and keep moving (In, Out and Loop), from presets.
 * @module motion
 */
/** Point: In, Out and Loop presets; an addon declares one with `defineMotionPreset`. */
export { defineMotionPreset, motionPresets } from "./motion.points";
/** Gives clips an In, Out or Loop, changes or removes it; starts a part of several one after another. */
export { setMotion, staggerMotion } from "./motion.commands";
/** Turns a part into keyframes that play the same. */
export { convertMotion } from "./motion.convert.command";
export type { Conversion, ConvertReason, MotionConverter } from "./motion.convert.types";
export type {
  Changes,
  KeptReason,
  MotionApi,
  MotionChange,
  MotionPresetDefinition,
  StaggerOrder,
} from "./motion.types";

/** Module definition, loaded by the app shell. */
export { motionModule } from "./motion.module";
/** Handle for `require(motionRef)` / `useModule(motionRef)`. */
export { motionRef } from "./motion.ref";
