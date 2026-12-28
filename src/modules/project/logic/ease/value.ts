import { z } from "zod";
import type { KeyEase } from "../../project.types";
import { BACKWARDS, cubicAt, cutCubic, goesForward, solveCubic, valueEase } from "./cubic";
import { projectConfig } from "../../project.config";
import type { EaseKind } from "./ease.types";

export const value: EaseKind<Extract<KeyEase, { kind: "value" }>> = {
  schema: z
    .object({
      kind: z.literal("value"),
      x1: z.number(),
      v1: z.number(),
      x2: z.number(),
      v2: z.number(),
    })
    .refine(({ x1, x2 }) => goesForward(x1, x2), BACKWARDS),
  params: {},
  // Its handles are in the value's units, so there is no progress to speak of.
  progress: (_, u) => u,
  valueAt({ x1, v1, x2, v2 }, u, from, to) {
    if (u === 0) return from;
    if (u === 1) return to;
    const change = to - from;
    return (
      from + cubicAt(v1, change + v2, change, solveCubic(x1, x2, u, projectConfig.ease.readSteps))
    );
  },
  split({ x1, v1, x2, v2 }, u, change = 0) {
    const { left, right } = cutCubic(
      [
        { x: 0, y: 0 },
        { x: x1, y: v1 },
        { x: x2, y: change + v2 },
        { x: 1, y: change },
      ],
      u,
    );
    return [valueEase(left, 1), valueEase(right, 1)];
  },
  mirror: ({ x1, v1, x2, v2 }) => ({ kind: "value", x1: 1 - x2, v1: v2, x2: 1 - x1, v2: v1 }),
  scale: (ease, k) => ({ ...ease, v1: ease.v1 * k, v2: ease.v2 * k }),
  movesBetweenEqualKeys: true,
};
