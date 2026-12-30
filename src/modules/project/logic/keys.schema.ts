import { z } from "zod";
import type { KeyEase, KeyTrack, KeyValue } from "../project.types";
import type { EaseSchema } from "./ease/ease.types";
import { EASE_KINDS } from "./ease/kinds";
import { paintSchema } from "./paint.schema";

/** What a key does on the way to the next one. */
export const keyEase = z.discriminatedUnion(
  "kind",
  Object.values(EASE_KINDS).map((kind) => kind.schema) as [EaseSchema, ...EaseSchema[]],
) satisfies z.ZodType<KeyEase>;

const keyValue: z.ZodType<KeyValue> = z.lazy(() =>
  z.union([z.number(), z.string(), z.boolean(), z.array(keyValue), z.record(z.string(), keyValue)]),
);

/** What a key's value must be, for the blends that take one kind only. */
const VALUE_CHECKS: Partial<Record<KeyTrack["blend"], [string, (value: KeyValue) => boolean]>> = {
  number: ["number", (value) => typeof value === "number"],
  color: ["string", (value) => typeof value === "string"],
  paint: ["paint", (value) => paintSchema.safeParse(value).success],
};

const loop = z.enum(["loop", "pingpong", "offset"]);

/**
 * Whether a track can play: every key has a finite time, plain data that fits the `blend` and a
 * curve it knows, and a `value` curve sits on numbers only. Ranges and other fields aren't looked
 * at. There is no rule on order: playing expects keys sorted by `t`, so sort them before. Use it to
 * check, keeping the original: what it parses leaves out a curve's extra fields.
 */
export const keyTrackSchema: z.ZodType<KeyTrack> = z
  .looseObject({
    blend: z.enum(["number", "color", "step", "mix", "paint"]),
    before: loop.optional(),
    after: loop.optional(),
    keys: z.array(
      z.looseObject({
        // Playing never reads an id, so a file is never refused for one: the reader gives a new
        // one where it is missing or odd. The cast keeps `KeyTrack`'s type; it stays optional.
        id: z.any().optional() as z.ZodType<string>,
        t: z.number(),
        value: keyValue,
        ease: keyEase.optional(),
      }),
    ),
  })
  .superRefine(({ blend, keys }, ctx) => {
    const [wanted, fits] = VALUE_CHECKS[blend] ?? [];
    for (const { value, ease } of keys) {
      if (fits && !fits(value)) {
        ctx.addIssue({ code: "custom", message: `A ${blend} track needs ${wanted} values` });
      }
      if (ease?.kind === "value" && blend !== "number") {
        ctx.addIssue({ code: "custom", message: "A value curve needs a number track" });
      }
    }
  });
