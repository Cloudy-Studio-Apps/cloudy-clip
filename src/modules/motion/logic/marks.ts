/** Where the marks of a clip's motion sit on the timeline, and what they draw. */
import { clamp, MICROS_PER_SECOND, type Micros } from "@/core";
import {
  easeProgress,
  motionSpans,
  type Clip,
  type KeyEase,
  type LoopBlock,
  type MotionSpan,
} from "@/modules/project";
import { handleBoxes, timelineConfig, timeToPx, type DragEdge } from "@/modules/timeline";
import { motionConfig } from "../motion.config";
import type { EdgeDepth, EdgeSide, LoopWave } from "../motion.marks.types";
import type { Block, MotionPresets } from "../motion.types";

const { marks, parts, timing } = motionConfig;

/** In and Out, each from its own edge of the clip. */
export const EDGES: Record<DragEdge, EdgeSide> = {
  in: { other: "out", side: "left", cut: "before", there: (progress) => progress },
  out: { other: "in", side: "right", cut: "after", there: (progress) => 1 - progress },
};

/** Their names, In first. */
export const EDGE_NAMES = Object.keys(EDGES) as DragEdge[];

type Moving = Pick<Clip, "duration" | "motion">;

const DEPTHS: Record<DragEdge, (span: MotionSpan, duration: Micros) => EdgeDepth> = {
  in: ({ from, to }) => ({ wait: from, line: to }),
  out: ({ from, to }, duration) => ({ wait: duration - to, line: duration - from }),
};

/** Where a part of the clip plays, from its own edge; nothing for one it doesn't have. */
export function depthOf(clip: Moving, edge: DragEdge): EdgeDepth {
  const span = motionSpans(clip)[edge];
  return span ? DEPTHS[edge](span, clip.duration) : { wait: 0, line: 0 };
}

/**
 * Where all of a clip's marks and handles sit, as CSS variables: a drag writes them on their root by hand. Waits
 * and lengths are shares of the clip, which a zoom doesn't change; only the handles are in px.
 */
export function markVars(clip: Moving, pxPerSecond: number): Record<string, string> {
  const px = (time: Micros) => timeToPx(time, pxPerSecond);
  const [enter, leave] = [depthOf(clip, "in"), depthOf(clip, "out")];
  const boxes = handleBoxes(
    px(clip.duration),
    px(enter.line),
    px(leave.line),
    timelineConfig.clip.trimHandle,
  );
  const share = (time: Micros) => `${(time / clip.duration) * 100}%`;
  const of = (edge: DragEdge, { wait, line }: EdgeDepth) => ({
    [`--${edge}-wait`]: share(wait),
    [`--${edge}-length`]: share(Math.max(0, line - wait)),
    [`--${edge}-grip`]: `${boxes[edge].left}px`,
    [`--${edge}-grip-width`]: `${boxes[edge].size}px`,
  });
  return { ...of("in", enter), ...of("out", leave) };
}

/**
 * The length that puts a part's line this far from its own edge of the clip. When In and Out don't fit, both
 * shrink by `whole / (length + beside)`, so the stored length has to be longer than the one seen. What was cut
 * off on the part's own side doesn't count: a new length makes the part whole.
 */
export function lengthTo(clip: Clip, edge: DragEdge, line: Micros): Micros {
  const { delay, duration } = clip.motion![edge]!;
  const { other } = EDGES[edge];
  const next = clip.motion![other];
  const beside = next ? next.delay + next.duration : 0;
  const whole = clip.duration + (clip.motion!.cut?.[EDGES[other].cut] ?? 0);
  const length = line + beside > whole ? (line * beside) / (whole - line) : line;
  // As the tab's Speed slider, but never past the clip's own length or the one it has.
  const least = Math.min(timing.edge.min * MICROS_PER_SECOND, duration);
  const most = Math.max(timing.edge.max * MICROS_PER_SECOND, clip.duration, duration);
  return Math.round(clamp(length - delay, least, most));
}

/** How many still pictures a part has room for. */
export function stillsRoom(clip: Moving, edge: DragEdge, pxPerSecond: number): number {
  const { wait, line } = depthOf(clip, edge);
  const { most, width } = marks.stills;
  return Math.min(most, Math.floor(timeToPx(line - wait, pxPerSecond) / width));
}

/** A part's curve in a unit square, for an SVG `polyline`: how much of the clip is there, over the part's time. */
export function curveLine(edge: DragEdge, ease: KeyEase): string {
  const { samples, rise } = marks.curve;
  return Array.from({ length: samples + 1 }, (_, i) => {
    const y = 1 - EDGES[edge].there(easeProgress(ease, i / samples)) * rise;
    return `${(i / samples).toFixed(3)},${y.toFixed(3)}`;
  }).join(" ");
}

/** A Loop's turns over a clip this long. */
export function waveOf(loop: LoopBlock, length: Micros, pxPerSecond: number): LoopWave {
  const px = (time: Micros) => timeToPx(time, pxPerSecond);
  const { duration, delay, rest = 0, times = Infinity } = loop;
  const last = delay + times * (duration + rest) - rest;
  return {
    from: px(delay),
    to: px(Math.min(last, length)),
    period: px(duration + rest),
    turn: px(duration),
  };
}

/** What a part's mark says: "Enters: Slide, 0.6 s". */
export function markText(
  { find }: MotionPresets,
  part: keyof typeof parts,
  { preset, duration }: Block,
): string {
  const seconds = Number((duration / MICROS_PER_SECOND).toFixed(2));
  return `${parts[part].title}: ${find(preset)?.name ?? preset}, ${seconds} s`;
}
