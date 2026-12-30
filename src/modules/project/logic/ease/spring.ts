import { z } from "zod";
import type { KeyEase } from "../../project.types";
import type { EaseKind } from "./ease.types";
import { onStep, WHOLE } from "./plain";

const params = {
  bounces: { label: "Bounces", min: 0, max: 10, step: 0.5 },
  decay: { label: "Settle", min: 0, max: 12, step: 0.1 },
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
  family: true,
  // Its first swing past the value: half a swing in, the cosine is -1.
  knob: {
    at(ease) {
      if (ease.bounces < 1) return undefined;
      const u = 1 / (2 * ease.bounces);
      return { u, p: spring.progress(ease, u) };
    },
    pull(ease, { u, p }) {
      // Left where it is one way, its number stays, also one between two steps.
      const was = spring.knob!.at(ease);
      const bounces =
        u === was?.u ? ease.bounces : Math.max(1, onStep(params.bounces, 1 / Math.max(0, u) / 2));
      const level = bounces === ease.bounces && p === was?.p;
      if (p === undefined || level) return { ...ease, bounces };
      const at = 1 / (2 * bounces);
      // `progress` solved for the decay. At the value or under it there is no swing left: the most.
      const decay = -Math.log(Math.max(0, p - 1) / (1 - at)) / at;
      return { ...ease, bounces, decay: onStep(params.decay, decay) };
    },
  },
};
