import { definePoint } from "@/core";
import type { CurvePreset } from "./keyframe.types";

/** Curves that addons offer between two keys, after the built-in ones. Keyed by `id`. */
export const easePresets = definePoint<CurvePreset>("keyframe.easePresets", { keyOf: (p) => p.id });

/**
 * Declares a curve for {@link easePresets}. One whose curve doesn't parse or is a `value` one, or with
 * a built-in's id, is left out and logged.
 */
export const defineEasePreset = (preset: CurvePreset) => preset;
