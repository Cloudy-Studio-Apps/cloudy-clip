import { definePoint } from "@/core";
import type { TextAnimationPreset } from "./kinetic.types";

/** Every text animation preset (built-in and a plugin's). Keyed by `id`. */
export const textAnimationPresets = definePoint<TextAnimationPreset>("kinetic.presets", {
  keyOf: (preset) => preset.id,
});

/** Declares a text animation preset; contribute it to `textAnimationPresets`. */
export function defineTextAnimation(preset: TextAnimationPreset): TextAnimationPreset {
  return preset;
}
