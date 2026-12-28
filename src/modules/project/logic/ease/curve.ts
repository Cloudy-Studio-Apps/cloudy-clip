import { z } from "zod";
import type { BezierSegment, EasePart, KeyEase, Vec2 } from "../../project.types";
import {
  cubicAt,
  cutCubic,
  cutHandlesX,
  flatEase,
  goesForward,
  handlesX,
  meetAt,
  refitSegments,
  solveCubic,
} from "./cubic";
import { projectConfig } from "../../project.config";
import type { EaseKind } from "./ease.types";

const ORIGIN: Vec2 = { x: 0, y: 0 };

/** Each part with where it starts: the end of the one before. */
function segmentsOf(parts: readonly EasePart[]): BezierSegment[] {
  return parts.map(({ x1, y1, x2, y2, x, y }, i) => [
    parts[i - 1] ?? ORIGIN,
    { x: x1, y: y1 },
    { x: x2, y: y2 },
    { x, y },
  ]);
}

/** Which part holds `u`. */
function partAt(parts: readonly EasePart[], u: number): number {
  const i = parts.findIndex(({ x }) => u < x);
  return i < 0 ? parts.length - 1 : i;
}

/** Whether the parts run end to end to (1, 1), each wide enough and never back in time. */
function isWhole(parts: readonly EasePart[]): boolean {
  const last = parts.at(-1);
  if (last?.x !== 1 || last.y !== 1) return false;
  return segmentsOf(parts).every((segment) => {
    const { x1, x2 } = handlesX(segment);
    return (
      segment[3].x - segment[0].x >= projectConfig.ease.minPart - projectConfig.ease.handleSlack &&
      goesForward(x1, x2)
    );
  });
}

/**
 * The curve of a half: its segments scaled back to the unit square, however little it changes, so
 * its motion stays. Linear only when it ends right where it starts, with no height to scale by.
 */
function half(segments: readonly BezierSegment[], change: number | undefined): KeyEase {
  const flat = segments.length === 1 ? flatEase(segments[0]!, change) : undefined;
  if (flat) return flat;
  const from = segments[0]![0];
  const to = segments.at(-1)![3];
  if (Math.abs(to.y - from.y) < projectConfig.ease.zeroChange) return { kind: "linear" };
  const scaled = (p: Vec2): Vec2 => ({
    x: (p.x - from.x) / (to.x - from.x),
    y: (p.y - from.y) / (to.y - from.y),
  });
  const parts = segments.map((segment) => {
    const [start, a, b, end] = segment.map(scaled) as BezierSegment;
    const { x1, x2 } = cutHandlesX([start, a, b, end]);
    const x = (part: number) => start.x + part * (end.x - start.x);
    return { x1: x(x1), y1: a.y, x2: x(x2), y2: b.y, ...end };
  });
  return { kind: "curve", parts };
}

const part = z.object({
  x1: z.number(),
  y1: z.number(),
  x2: z.number(),
  y2: z.number(),
  x: z.number(),
  y: z.number(),
});

export const curve: EaseKind<Extract<KeyEase, { kind: "curve" }>> = {
  schema: z.object({
    kind: z.literal("curve"),
    parts: z
      .array(part)
      .min(1)
      .max(projectConfig.ease.maxParts)
      .refine(
        isWhole,
        `Parts must run end to end from (0, 0) to (1, 1), each at least ${projectConfig.ease.minPart} wide, and time can't go back`,
      ),
  }),
  params: {},
  progress({ parts }, u) {
    if (u === 0 || u === 1) return u;
    const i = partAt(parts, u);
    const { x1, y1, x2, y2, x, y } = parts[i]!;
    const from = parts[i - 1] ?? ORIGIN;
    const width = x - from.x;
    const s = solveCubic(
      (x1 - from.x) / width,
      (x2 - from.x) / width,
      (u - from.x) / width,
      projectConfig.ease.readSteps,
    );
    return from.y + cubicAt(y1 - from.y, y2 - from.y, y - from.y, s);
  },
  split(ease, u, change) {
    const { parts } = ease;
    const segments = segmentsOf(parts);
    const i = partAt(parts, u);
    const segment = segments[i]!;
    // Too close to a joint to leave a part wide enough: the cut is made there.
    const joint =
      i > 0 && u - segment[0].x < projectConfig.ease.minPart
        ? i
        : i < parts.length - 1 && segment[3].x - u < projectConfig.ease.minPart
          ? i + 1
          : undefined;
    const { left, right } = cutCubic(segment, u);
    const before = joint === undefined ? [...segments.slice(0, i), left] : segments.slice(0, joint);
    const after = joint === undefined ? [right, ...segments.slice(i + 1)] : segments.slice(joint);
    const [last, first] = meetAt(before.pop()!, after.shift()!, curve.progress(ease, u));
    return [half([...before, last], change), half([first, ...after], change)];
  },
  mirror: ({ parts }) => ({
    kind: "curve",
    parts: segmentsOf(parts)
      .reverse()
      .map(([from, a, b]) => ({
        x1: 1 - b.x,
        y1: 1 - b.y,
        x2: 1 - a.x,
        y2: 1 - a.y,
        x: 1 - from.x,
        y: 1 - from.y,
      })),
  }),
  refit: (ease, from, to) => refitSegments(ease, segmentsOf(ease.parts), from, to, half),
  jumps: ({ parts }) => parts.slice(0, -1).map(({ x }) => x),
};
