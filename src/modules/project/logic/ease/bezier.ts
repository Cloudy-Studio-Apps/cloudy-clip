import { z } from "zod";
import { roundTo } from "@/core";
import type { BezierSegment, KeyEase } from "../../project.types";
import {
  BACKWARDS,
  cubicAt,
  cutCubic,
  cutHandlesX,
  flatEase,
  goesForward,
  meetAt,
  refitSegments,
  solveCubic,
} from "./cubic";
import { projectConfig } from "../../project.config";
import type { EaseKind } from "./ease.types";

/** A `bezier` curve from its four numbers. */
export const bezierEase = (x1: number, y1: number, x2: number, y2: number): KeyEase => ({
  kind: "bezier",
  x1,
  y1,
  x2,
  y2,
});

function half(segment: BezierSegment, change: number | undefined): KeyEase {
  const flat = flatEase(segment, change);
  if (flat) return flat;
  const [from, a, b, to] = segment;
  const height = to.y - from.y;
  const { x1, x2 } = cutHandlesX(segment);
  return { kind: "bezier", x1, y1: (a.y - from.y) / height, x2, y2: (b.y - from.y) / height };
}

const segmentOf = ({ x1, y1, x2, y2 }: Extract<KeyEase, { kind: "bezier" }>): BezierSegment => [
  { x: 0, y: 0 },
  { x: x1, y: y1 },
  { x: x2, y: y2 },
  { x: 1, y: 1 },
];

/**
 * A part of the way (a number of a handle, where a hold jumps) seen from the other end. One written with
 * `decimals` stays so, or a preset played backwards wouldn't be one; the longer ones a cut leaves keep
 * what they have.
 */
export function flip(n: number): number {
  const { decimals } = projectConfig.ease;
  return roundTo(n, decimals) === n ? roundTo(1 - n, decimals) : 1 - n;
}

/** `x` is a part of the way in time; `y` is free, so a curve can overshoot. */
const params = {
  x1: { label: "X1", min: 0, max: 1, step: 0.01 },
  y1: { label: "Y1", min: -Infinity, max: Infinity, step: 0.01 },
  x2: { label: "X2", min: 0, max: 1, step: 0.01 },
  y2: { label: "Y2", min: -Infinity, max: Infinity, step: 0.01 },
};

export const bezier: EaseKind<Extract<KeyEase, { kind: "bezier" }>> = {
  schema: z
    .object({
      kind: z.literal("bezier"),
      x1: z.number(),
      y1: z.number(),
      x2: z.number(),
      y2: z.number(),
    })
    .refine(({ x1, x2 }) => goesForward(x1, x2), BACKWARDS),
  params,
  progress: ({ x1, y1, x2, y2 }, u) =>
    u === 0 || u === 1
      ? u
      : cubicAt(y1, y2, 1, solveCubic(x1, x2, u, projectConfig.ease.readSteps)),
  split(ease, u, change) {
    const cut = cutCubic(segmentOf(ease), u);
    const [left, right] = meetAt(cut.left, cut.right, bezier.progress(ease, u));
    return [half(left, change), half(right, change)];
  },
  mirror: ({ x1, y1, x2, y2 }) => ({
    kind: "bezier",
    x1: flip(x2),
    y1: flip(y2),
    x2: flip(x1),
    y2: flip(y1),
  }),
  refit: (ease, from, to) =>
    refitSegments(ease, [segmentOf(ease)], from, to, ([segment], change) => half(segment!, change)),
};
