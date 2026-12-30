import { MICROS_PER_SECOND } from "@/core";
import { DEFAULT_SOUND, fadeLevel } from "@/modules/project";

const STEPS = 16;

/**
 * The edge of a fade-in as a unit square (x along the fade, y down from the top of the clip):
 * the equal-power level the preview and the export use, `1 - level`. A fade-out is the mirror.
 */
export const FADE_CURVE: readonly (readonly [number, number])[] = Array.from(
  { length: STEPS + 1 },
  (_, i) => {
    const x = i / STEPS;
    const level = fadeLevel(
      { ...DEFAULT_SOUND, fadeIn: MICROS_PER_SECOND },
      { start: 0, duration: MICROS_PER_SECOND },
      x * MICROS_PER_SECOND,
    );
    return [x, 1 - level] as const;
  },
);

/** The points of the line along the curve, for an SVG `polyline`. */
export const FADE_LINE = FADE_CURVE.map(([x, y]) => `${x},${y}`).join(" ");

/** The points of the attenuated area above the curve, for an SVG `polygon`. */
export const FADE_AREA = `0,0 ${FADE_LINE} 1,0`;
