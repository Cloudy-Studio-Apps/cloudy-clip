import { z } from "zod";
import type { KeyEase } from "../../project.types";
import type { EaseKind } from "./ease.types";

/** For a curve that stays the same cut or reversed, or can't be: both halves take it whole, and so does its mirror. */
export const WHOLE = {
  split: <E extends KeyEase>(ease: E): readonly [E, E] => [ease, ease],
  mirror: <E extends KeyEase>(ease: E): E => ease,
};

export const linear: EaseKind<Extract<KeyEase, { kind: "linear" }>> = {
  ...WHOLE,
  schema: z.object({ kind: z.literal("linear") }),
  params: {},
  progress: (_, u) => u,
};

export const hold: EaseKind<Extract<KeyEase, { kind: "hold" }>> = {
  ...WHOLE,
  schema: z.object({ kind: z.literal("hold") }),
  params: {},
  progress: (_, u) => (u < 1 ? 0 : 1),
};
