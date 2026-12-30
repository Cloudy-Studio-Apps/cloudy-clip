import { definePoint } from "@/core";
import type { PropertyTree, PropsOf } from "@/modules/element";
import type { MotionPresetDefinition } from "./motion.types";

/** Every In, Out and Loop preset (built-in and a plugin's). Keyed by `id`. */
export const motionPresets = definePoint<MotionPresetDefinition>("motion.presets", {
  keyOf: (preset) => preset.id,
});

/** Declares a motion preset, its options typed by its `properties`; contribute it to `motionPresets`. */
export function defineMotionPreset<P extends PropertyTree>(
  definition: MotionPresetDefinition<PropsOf<P>> & { properties: P },
): MotionPresetDefinition {
  return definition;
}
