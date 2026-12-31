/** The schema of a clip's motion, shared by the commands that set it and by opening a file. */
import { z } from "zod";
import { projectConfig } from "../project.config";
import type { ClipMotion, EdgeChannel, FieldRanges, LoopChannel } from "../project.types";
import { keyEase } from "./keys.schema";

const { ranges, reach } = projectConfig.motion;

const wait = z.number().int().min(0);
const length = z.number().int().positive();
const share = z.number().min(0).max(1);
const fromCenter = z.number().min(-reach).max(reach);
const OUT_OF_RANGE = { message: "A value is outside its field's range" };

/** A curve's shape only: a `value` curve is in the units of two keys, and there are none here. */
export const shapeEase = keyEase.refine(({ kind }) => kind !== "value", {
  message: "A curve in a value's own units can't be used here",
});

/** The field of a channel, one of those `ranges` names, and whether a value of it is inside its range. */
function fieldsOf<F extends string>(ranges: FieldRanges<F>) {
  return {
    field: z.enum(Object.keys(ranges) as [F, ...F[]]) as unknown as z.ZodType<F>,
    inRange: (of: F, value: number) => value >= ranges[of].min && value <= ranges[of].max,
  };
}

/** The schema of an edge channel over the fields and ranges given. */
export function edgeChannelSchema<F extends string>(
  ranges: FieldRanges<F>,
): z.ZodType<EdgeChannel<F>> {
  const { field, inRange } = fieldsOf(ranges);
  return z
    .strictObject({ field, away: z.number(), by: z.number().positive().max(1).optional() })
    .refine((channel) => inRange(channel.field, channel.away), OUT_OF_RANGE);
}

/** The schema of a loop channel over the fields and ranges given: its points in order. */
export function loopChannelSchema<F extends string>(
  ranges: FieldRanges<F>,
): z.ZodType<LoopChannel<F>> {
  const { field, inRange } = fieldsOf(ranges);
  return z
    .strictObject({
      field,
      points: z
        .array(z.strictObject({ at: share, value: z.number(), ease: shapeEase.optional() }))
        .min(1)
        .refine((points) => points.every(({ at }, i) => i === 0 || at >= points[i - 1]!.at), {
          message: "Points must be in order",
        }),
    })
    .refine(
      (channel) => channel.points.every(({ value }) => inRange(channel.field, value)),
      OUT_OF_RANGE,
    );
}

/** What the three parts have in common. */
const block = {
  preset: z.string().min(1),
  duration: length,
  options: z.record(z.string(), z.unknown()),
  blur: share.optional(),
};

const add = z.strictObject({
  fade: z.literal(true).optional(),
  size: z.number().min(ranges.scale.min).max(ranges.scale.max).optional(),
  turn: z.number().min(ranges.rotation.min).max(ranges.rotation.max).optional(),
});

const edge = z.strictObject({
  ...block,
  add: add.optional(),
  delay: wait,
  channels: z.array(edgeChannelSchema(ranges)),
  ease: shapeEase,
  origin: z.strictObject({ x: fromCenter, y: fromCenter }).optional(),
});

const loop = z.strictObject({
  ...block,
  // Any whole number: a split moves it back, under 0 too.
  delay: z.number().int(),
  channels: z.array(loopChannelSchema(ranges)),
  rest: wait.optional(),
  times: length.optional(),
});

/** A clip's motion. Each part, `cut` and `held` can be checked alone, as an object with only that one. */
export const clipMotionSchema: z.ZodType<ClipMotion> = z.strictObject({
  in: edge.optional(),
  out: edge.optional(),
  loop: loop.optional(),
  cut: z.strictObject({ before: wait, after: wait }).optional(),
  held: z.literal(true).optional(),
});
