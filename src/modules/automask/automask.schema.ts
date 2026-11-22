import { z } from "zod";

const finite = z.number().finite();

/** A click on the output frame, in output px from its top-left; `include: false` marks what to leave out. */
export const autoPoint = z.object({ x: finite, y: finite, include: z.boolean() });

/** A box on the output frame, in output px from its top-left. */
export const autoBox = z.object({
  x: finite,
  y: finite,
  width: finite.positive(),
  height: finite.positive(),
});

/** The three refine sliders, each 0..100 (checked by the command, which fails with `automask.invalid`). */
export const autoRefine = z.object({
  consistency: finite,
  cleanup: finite,
  edge: finite,
});

/** How an auto mask is tracked. */
export const autoQuality = z.enum(["faster", "better"]);

/** A time in microseconds. */
export const micros = z.number().int().min(0);
