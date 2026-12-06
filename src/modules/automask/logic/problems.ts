import type { Micros } from "@/core";
import type { FrameScore, ProblemSpan } from "../automask.types";

/** A frame whose predicted IoU is under this is unsure. */
export const WEAK_IOU = 0.8;
/** A mask area changing by more than this (a fraction) from the frame before is unsure. */
export const AREA_JUMP = 0.35;
/** The area jump isn't tested when the frame before covers less than this of the picture. */
const TINY_AREA = 0.002;

/**
 * The stretches of a tracked mask that need a look: `lost` where the object score is 0 or less,
 * `unsure` where the IoU is weak or the area jumps. Frames of one kind with a gap of at most one
 * frame merge; a span runs to the end of its last frame.
 */
export function problemSpans(scores: FrameScore[], frame: Micros): ProblemSpan[] {
  const sorted = [...scores].sort((a, b) => a.atUs - b.atUs);
  const out: ProblemSpan[] = [];
  let lastAt = 0;
  sorted.forEach((s, i) => {
    const prev = sorted[i - 1];
    const jump =
      prev !== undefined &&
      prev.area >= TINY_AREA &&
      Math.abs(s.area - prev.area) / prev.area > AREA_JUMP;
    const kind = s.score <= 0 ? "lost" : s.iou < WEAK_IOU || jump ? "unsure" : null;
    if (!kind) return;
    const tail = out[out.length - 1];
    if (tail && tail.kind === kind && s.atUs - lastAt <= 2 * frame) tail.to = s.atUs + frame;
    else out.push({ from: s.atUs, to: s.atUs + frame, kind });
    lastAt = s.atUs;
  });
  return out;
}

/** The length of one frame from scores sorted by time: their smallest step (0 for one frame). */
export function frameOf(scores: readonly FrameScore[]): Micros {
  let frame = Infinity;
  for (let i = 1; i < scores.length; i++) {
    const step = scores[i]!.atUs - scores[i - 1]!.atUs;
    if (step > 0 && step < frame) frame = step;
  }
  return Number.isFinite(frame) ? frame : 0;
}

/** The start of the problem span before (`dir` -1) or after (1) `now`, among their `starts`; undefined when there is none. */
export function stepProblem(
  starts: readonly Micros[],
  now: Micros,
  dir: 1 | -1,
): Micros | undefined {
  const sorted = [...starts].sort((a, b) => a - b);
  return dir > 0 ? sorted.find((s) => s > now + 1000) : sorted.filter((s) => s < now - 1000).at(-1);
}
