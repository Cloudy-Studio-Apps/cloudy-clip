import { z } from "zod";
import type { KeyEase } from "../../project.types";
import { projectConfig } from "../../project.config";
import type { EaseKind } from "./ease.types";
import { WHOLE } from "./plain";

const params = { count: { label: "Steps", min: 1, max: 100, step: 1 } };

export const steps: EaseKind<Extract<KeyEase, { kind: "steps" }>> = {
  ...WHOLE,
  uncuttable: true,
  schema: z.object({
    kind: z.literal("steps"),
    count: z.number().int().min(params.count.min).max(params.count.max),
  }),
  params,
  progress: ({ count }, u) =>
    u === 1 ? 1 : Math.floor(u * count + projectConfig.ease.stepSlack) / count,
  jumps: ({ count }) => Array.from({ length: count - 1 }, (_, i) => (i + 1) / count),
};
