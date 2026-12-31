/** The schema of a text's animations, for the commands that set them, and those of a list that can be played. */
import { z } from "zod";
import { edgeChannelSchema, loopChannelSchema, shapeEase } from "@/modules/project";
import type {
  TextAnimation,
  TextField,
  TextOrder,
  TextUnit,
  TextWhen,
} from "../text.animation.types";
import { textConfig } from "../text.config";

const { most, ranges } = textConfig.animations;

/** What an animation can move by, from the smallest. */
export const textUnit = z.enum(["letter", "word", "line", "all"] satisfies TextUnit[]);
/** The orders its pieces can go in. */
export const textOrder = z.enum([
  "forward",
  "backward",
  "middle",
  "edges",
  "random",
] satisfies TextOrder[]);
/** When it can play. */
export const textWhen = z.enum(["start", "end", "loop"] satisfies TextWhen[]);

const wait = z.number().int().min(0);
const length = z.number().int().positive();
const pivot = z.number().min(ranges.pivot.min).max(ranges.pivot.max);

const base = {
  id: z.string().min(1),
  preset: z.string().min(1),
  off: z.literal(true).optional(),
  by: textUnit,
  order: textOrder,
  overlap: z.number().min(ranges.overlap.min).max(ranges.overlap.max),
  duration: length,
  pivot: z.strictObject({ x: pivot, y: pivot }).optional(),
};

const edge = z.strictObject({
  ...base,
  when: textWhen.exclude(["loop"]),
  delay: wait,
  channels: z.array(edgeChannelSchema<TextField>(ranges.fields)),
  ease: shapeEase,
  reveal: z.literal(true).optional(),
  cursor: z.literal(true).optional(),
  cut: z.strictObject({ before: wait, after: wait }).optional(),
});

const loop = z.strictObject({
  ...base,
  when: textWhen.extract(["loop"]),
  // Any whole number: a split moves it back, under 0 too.
  delay: z.number().int(),
  channels: z.array(loopChannelSchema<TextField>(ranges.fields)),
  rest: wait.optional(),
});

const animation: z.ZodType<TextAnimation> = z.discriminatedUnion("when", [edge, loop]);

/** A text's `animations`: each as its `when` asks, no two with one id. */
export const textAnimationsSchema: z.ZodType<TextAnimation[]> = z
  .array(animation)
  .max(most)
  .refine((list) => new Set(list.map(({ id }) => id)).size === list.length, {
    message: "Two animations have the same id",
  });

/** The entries of a stored value that are as the schema says, on or off; of two with one id, the first. */
export function readAnimations(list: unknown): TextAnimation[] {
  if (!Array.isArray(list)) return [];
  const ids = new Set<string>();
  return (list as TextAnimation[]).filter((entry) => {
    if (!animation.safeParse(entry).success || ids.has(entry.id)) return false;
    ids.add(entry.id);
    return true;
  });
}

const NONE: readonly TextAnimation[] = [];
const kept = new WeakMap<object, readonly TextAnimation[]>();

/** The entries that can be played: on, and as the schema says. Kept by list, so a frame costs nothing. */
export function playable(list: unknown): readonly TextAnimation[] {
  if (!Array.isArray(list) || list.length === 0) return NONE;
  const known = kept.get(list);
  if (known) return known;
  const played = readAnimations(list).filter(({ off }) => !off);
  kept.set(list, played);
  return played;
}
