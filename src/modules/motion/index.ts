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
/** The values of `T` a change gives; `@/core`'s. */
export type { Changes } from "@/core";
export type {
  KeptReason,
  MotionApi,
  MotionChange,
  MotionPresetDefinition,
  PartRun,
  StaggerOrder,
} from "./motion.types";

/** The curve of an In with that of its Out, and the waves of a loop: what another kind of animation shares. */
export { bump, pairOf, swing } from "./presets/options";
/** The motion module's numbers; its `wave`, `play` and `tab` are what others need. */
export { motionConfig } from "./motion.config";
/** Module definition, loaded by the app shell. */
export { motionModule } from "./motion.module";
/** Handle for `require(motionRef)` / `useModule(motionRef)`. */
export { motionRef } from "./motion.ref";
