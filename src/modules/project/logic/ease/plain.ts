import { z } from "zod";
import { clamp, roundTo } from "@/core";
import type { KeyEase } from "../../project.types";
import { projectConfig } from "../../project.config";
import { flip } from "./bezier";
import type { EaseKind, EaseParam } from "./ease.types";

/** For a curve that stays the same cut or reversed, or can't be: both halves take it whole, and so does its mirror. */
export const WHOLE = {
  split: <E extends KeyEase>(ease: E): readonly [E, E] => [ease, ease],
  mirror: <E extends KeyEase>(ease: E): E => ease,
};

/** A number of a curve brought into its range and to its nearest step. */
export const onStep = ({ min, max, step }: EaseParam, n: number): number =>
  roundTo(Math.round(clamp(n, min, max) / step) * step, projectConfig.ease.decimals);

export const linear: EaseKind<Extract<KeyEase, { kind: "linear" }>> = {
  ...WHOLE,
  schema: z.object({ kind: z.literal("linear") }),
  params: {},
  progress: (_, u) => u,
};

type Hold = Extract<KeyEase, { kind: "hold" }>;

const params = { at: { label: "Jumps at", min: 0, max: 1, step: 0.01, missing: 1 } };

/** Where a hold jumps. */
const atOf = ({ at = params.at.missing }: Hold) => at;

/** The hold that jumps at this part of the way. */
const jumpingAt = (at: number): Hold =>
  at === params.at.missing ? { kind: "hold" } : { kind: "hold", at };

export const hold: EaseKind<Hold> = {
  schema: z
    .object({
      kind: z.literal("hold"),
      at: z.number().min(params.at.min).max(params.at.max).optional(),
    })
    .overwrite((ease) => jumpingAt(atOf(ease))),
  params,
  progress: ({ at }, u) =>
    u === 1 || (at !== undefined && u >= at - projectConfig.ease.stepSlack) ? 1 : 0,
  // The half without the jump lies on one level, and waits.
  split(ease, u) {
    const at = atOf(ease);
    return u < at
      ? [{ kind: "hold" }, jumpingAt((at - u) / (1 - u))]
      : [jumpingAt(at / u), { kind: "hold" }];
  },
  mirror: (ease) => jumpingAt(flip(atOf(ease))),
  // At an end it jumps on a key, whose time says it already.
  jumps: (ease) => [atOf(ease)].filter((at) => at > 0 && at < 1),
  corner: { at: atOf, to: jumpingAt },
  family: true,
};
