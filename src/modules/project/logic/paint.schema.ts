// The schemas of a gradient and of a paint (a color or a gradient).
import { z } from "zod";
import { projectConfig } from "../project.config";
import type { Gradient, Paint } from "../project.types";
import { hexColor } from "./color.schema";

const { stops, maxAngle } = projectConfig.gradient;
const unit = z.number().min(0).max(1);

/** A whole gradient, stops and all. Colors are stored lowercase, as `color` values are. */
export const gradientSchema = z.strictObject({
  type: z.enum(["linear", "radial"]),
  angle: z.number().min(-maxAngle).max(maxAngle),
  stops: z
    .array(
      z.strictObject({
        at: unit,
        color: hexColor,
        opacity: unit,
      }),
    )
    .min(stops.least)
    .max(stops.most),
}) satisfies z.ZodType<Gradient>;

/** A paint: a `#rrggbb` color or a whole gradient. */
export const paintSchema = z.union([hexColor, gradientSchema]) satisfies z.ZodType<Paint>;
