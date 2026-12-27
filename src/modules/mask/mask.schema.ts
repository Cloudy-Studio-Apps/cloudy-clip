import { z } from "zod";
import { isPlainObject } from "@/core";
import { MARKER_COLORS, type KeyValue, type PointId } from "@/modules/project";
import { POINT_COORDS } from "./logic/keys";

const finite = z.number().finite();

/** The most points a path mask takes from input. */
export const MAX_POINTS = 2000;

/** A point of a path mask: handles default to 0 (a corner). */
export const maskPoint = z.object({
  x: finite,
  y: finite,
  inX: finite.optional(),
  inY: finite.optional(),
  outX: finite.optional(),
  outY: finite.optional(),
});

/** Why a value isn't a whole shape of the points in `order`, or undefined when it is. */
function shapeProblem(order: readonly PointId[], value: unknown): string | undefined {
  const point = `{ ${POINT_COORDS.join(", ")} }`;
  if (!isPlainObject(value)) return `a shape is every point of the mask by its id, each ${point}`;
  for (const id of order) {
    if (!Object.hasOwn(value, id)) return `point "${id}" is missing`;
    const given = value[id];
    const whole =
      isPlainObject(given) &&
      Object.keys(given).length === POINT_COORDS.length &&
      POINT_COORDS.every((c) => Number.isFinite(given[c]));
    if (!whole) return `point "${id}" has to be ${point}, six numbers`;
  }
  if (Object.keys(value).length === order.length) return undefined;
  const known = new Set(order);
  return `the mask has no point "${Object.keys(value).find((id) => !known.has(id))}"`;
}

/** A path mask's whole shape, as a key holds it: exactly the points in `order`, by id. */
export const shapeValue = (order: readonly PointId[]) =>
  z.custom<KeyValue>().superRefine((value, ctx) => {
    const message = shapeProblem(order, value);
    if (message) ctx.addIssue({ code: "custom", message });
  });

/** How a mask combines with the ones before it. */
export const maskMode = z.enum(["add", "subtract", "intersect", "difference"]);

/** The numbers of a mask that `mask.add` takes. Ranges are checked by `checkRange`. */
export const maskNumbers = z
  .object({
    opacity: finite,
    feather: finite,
    expansion: finite,
    x: finite,
    y: finite,
    rotation: finite,
    width: finite,
    height: finite,
    roundness: finite,
    points: finite,
    inner: finite,
  })
  .partial()
  .strict();

/** The numbers of a shape that `mask.update` can change. */
export const shapeNumbers = maskNumbers
  .pick({ width: true, height: true, roundness: true, points: true, inner: true })
  .extend({ scale: finite })
  .partial()
  .strict();

/** What `mask.update` can change besides the shape: everything but `id` and the points. */
export const maskPatch = z
  .object({
    name: z.string().trim().min(1),
    color: z.enum(MARKER_COLORS),
    on: z.boolean(),
    invert: z.boolean(),
    mode: maskMode,
    opacity: finite,
    feather: finite,
    expansion: finite,
    x: finite,
    y: finite,
    rotation: finite,
    shape: shapeNumbers,
  })
  .partial()
  .strict();
