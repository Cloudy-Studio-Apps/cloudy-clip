import type { BezierSegment, KeyEase } from "../../project.types";
import { splitCubic } from "../bezier";
import { projectConfig } from "../../project.config";

/** Why a pair of handles is refused, for the schemas. */
export const BACKWARDS =
  "Time can't go back: x1 >= 0, x2 <= 1 and x2 - x1 >= -sqrt(x1 * (1 - x2)) are needed";

/** Whether time never goes back on a cubic with its handles at `x1` and `x2` of its own width. */
export function goesForward(x1: number, x2: number): boolean {
  const reach = Math.sqrt(Math.max(0, x1) * Math.max(0, 1 - x2));
  return (
    x1 >= -projectConfig.ease.handleSlack &&
    x2 <= 1 + projectConfig.ease.handleSlack &&
    x2 - x1 >= -reach - projectConfig.ease.handleSlack
  );
}

/** The cubic from 0 to `end` with control points `a` and `b`, at its parameter `s`. */
export function cubicAt(a: number, b: number, end: number, s: number): number {
  return 3 * (1 - s) * (1 - s) * s * a + 3 * (1 - s) * s * s * b + s * s * s * end;
}

/** The parameter where the cubic with handles at `x1` and `x2` is at `x`, by `steps` halvings. */
export function solveCubic(x1: number, x2: number, x: number, steps: number): number {
  let low = 0;
  let high = 1;
  for (let i = 0; i < steps; i++) {
    const mid = (low + high) / 2;
    if (cubicAt(x1, x2, 1, mid) < x) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

/** Where a segment's two handles sit, as fractions of its width. */
export function handlesX([from, a, b, to]: BezierSegment): { x1: number; x2: number } {
  const width = to.x - from.x;
  return { x1: (a.x - from.x) / width, x2: (b.x - from.x) / width };
}

/**
 * `handlesX` of a segment that came out of a cut. A cut very near an end is scaled up so much that
 * rounding can break the rule of `goesForward`, and the project file would refuse the curve; the
 * handles are then shortened by the same factor, just enough to meet it.
 */
export function cutHandlesX(segment: BezierSegment): { x1: number; x2: number } {
  const { x1, x2 } = handlesX(segment);
  const out = Math.max(0, x1);
  const into = Math.max(0, 1 - x2);
  // Over 1 is the rule broken, written so that it grows with both handles alike.
  const over = out + into - Math.sqrt(out * into);
  return over > 1 ? { x1: out / over, x2: 1 - into / over } : { x1: out, x2: Math.min(1, x2) };
}

/** The segment cut where its `x` is, exactly. */
export function cutCubic(segment: BezierSegment, x: number) {
  const [from, , , to] = segment;
  const { x1, x2 } = handlesX(segment);
  return splitCubic(
    ...segment,
    solveCubic(x1, x2, (x - from.x) / (to.x - from.x), projectConfig.ease.cutSteps),
  );
}

/**
 * The segments on both sides of a cut, made to meet at the height `y`: the value read at the cut,
 * which is the one the new key takes. Scaled to any other height, a half that changes little would
 * come out many times too tall.
 */
export function meetAt(
  [from, a, b, end]: BezierSegment,
  [, c, d, to]: BezierSegment,
  y: number,
): [BezierSegment, BezierSegment] {
  const meet = { x: end.x, y };
  return [
    [from, a, b, meet],
    [meet, c, d, to],
  ];
}

/** The segment as a `value` curve: only its width goes back to 0..1, its heights times `scale`. */
export function valueEase(
  segment: BezierSegment,
  scale: number,
): Extract<KeyEase, { kind: "value" }> {
  const [from, a, b, to] = segment;
  const { x1, x2 } = cutHandlesX(segment);
  return { kind: "value", x1, v1: (a.y - from.y) * scale, x2, v2: (b.y - to.y) * scale };
}

/**
 * The curve of a half that is one segment ending about where it starts, too flat to scale its
 * handles back to 0..1: a `value` for a number that changes by `change`, else linear. Undefined
 * when the half does move.
 */
export function flatEase(segment: BezierSegment, change: number | undefined): KeyEase | undefined {
  if (Math.abs(segment[3].y - segment[0].y) >= projectConfig.ease.flatChange) return undefined;
  return change === undefined ? { kind: "linear" } : valueEase(segment, change);
}

/**
 * What `refit` of a kind made of beziers gives. `half` scales segments back to the unit square, as
 * it does with a cut's.
 */
export function refitSegments(
  ease: KeyEase,
  segments: readonly BezierSegment[],
  from: number,
  to: number,
  half: (segments: readonly BezierSegment[], change: number) => KeyEase,
): KeyEase {
  const tall = segments.some((s) =>
    s.some(({ y }) => y < projectConfig.ease.tallBelow || y > projectConfig.ease.tallAbove),
  );
  if (!tall) return ease;
  // Between equal keys it had no size: nothing to keep.
  if (from === 0) return { kind: "linear" };
  const ramp = to / from - 1;
  return half(
    segments.map((s) => s.map(({ x, y }) => ({ x, y: y + x * ramp })) as BezierSegment),
    from,
  );
}
