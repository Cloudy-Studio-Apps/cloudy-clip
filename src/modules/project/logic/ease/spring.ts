import { z } from "zod";
import type { KeyEase } from "../../project.types";
import type { EaseKind } from "./ease.types";
import { WHOLE } from "./plain";

const params = {
  bounces: { label: "Bounces", min: 0, max: 10, step: 0.5 },
  decay: { label: "Decay", min: 0, max: 12, step: 0.1 },
};

export const spring: EaseKind<Extract<KeyEase, { kind: "spring" }>> = {
  ...WHOLE,
  uncuttable: true,
  schema: z.object({
    kind: z.literal("spring"),
    bounces: z.number().min(params.bounces.min).max(params.bounces.max),
    decay: z.number().min(params.decay.min).max(params.decay.max),
  }),
  params,
  // `1 - u` brings it to rest on the target exactly, however slow the decay.
  progress: ({ bounces, decay }, u) =>
    1 - (1 - u) * Math.exp(-decay * u) * Math.cos(2 * Math.PI * bounces * u),
};
