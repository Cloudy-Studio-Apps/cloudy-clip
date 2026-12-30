/** A clip's motion with one part replaced, and how late a part can start. */
import type { Micros } from "@/core";
import {
  motionSpans,
  type Clip,
  type ClipMotion,
  type EdgeBlock,
  type LoopBlock,
  type MotionPart,
  type MotionSpan,
} from "@/modules/project";

type Moving = Pick<Clip, "duration" | "motion">;

/** In and Out mirrored: the other one, whose side of `cut` it is, and a span's distance to its own edge of the clip. */
const SIDES = {
  in: { other: "out", cut: "before", toEdge: ({ from }: MotionSpan) => from },
  out: { other: "in", cut: "after", toEdge: ({ to }: MotionSpan, end: Micros) => end - to },
} as const;

const lengthOf = (block: EdgeBlock | LoopBlock) => block.delay + block.duration;

/** The block made to fit in `room` (over 0), its wait and its length in proportion. */
function squeezed(block: EdgeBlock, room: Micros): EdgeBlock {
  const length = lengthOf(block);
  if (length <= room) return block;
  const delay = Math.min(Math.round((block.delay * room) / length), room - 1);
  return { ...block, delay, duration: room - delay };
}

/**
 * The motion with a new In or Out, or without one, and what a split had cut off on that side forgotten.
 * A piece of the other part plays on as it did: the new one takes the room it leaves, and without any
 * is stored but doesn't show.
 */
function withEdge(clip: Moving, part: "in" | "out", block: EdgeBlock | undefined): ClipMotion {
  const { duration, motion } = clip;
  const { other, cut } = SIDES[part];
  const piece = motion?.[other];
  const loop = motion?.loop && { loop: motion.loop };
  if (!piece) return { ...(block && { [part]: block }), ...loop };

  const span = motionSpans(clip)[other]!;
  const far = motion.cut?.[SIDES[other].cut] ?? 0;
  // How much of the clip the other part leaves free on this side; under 0 it was cut here too.
  const room = SIDES[part].toEdge(span, duration);
  if (far === 0 && room >= 0) return { ...(block && { [part]: block }), [other]: piece, ...loop };

  const fits = block && (room > 0 ? squeezed(block, room) : block);
  const near = room > 0 ? 0 : (block ? lengthOf(block) : 0) - room;
  return {
    ...(fits && { [part]: fits }),
    [other]: {
      ...piece,
      delay: SIDES[other].toEdge(span, duration) + far,
      duration: Math.max(1, span.to - span.from),
    },
    ...((near > 0 || far > 0) && {
      cut: { [cut]: near, [SIDES[other].cut]: far } as ClipMotion["cut"],
    }),
    ...loop,
  };
}

/** The clip's motion with a new block as a part, or without that part; undefined when nothing is left. */
export function withPart(
  clip: Moving,
  part: MotionPart,
  block: EdgeBlock | LoopBlock | undefined,
): ClipMotion | undefined {
  const next: ClipMotion =
    part === "loop" ? { ...clip.motion } : withEdge(clip, part, block as EdgeBlock | undefined);
  if (part === "loop") {
    if (block) next.loop = block as LoopBlock;
    else delete next.loop;
  }
  return Object.keys(next).length > 0 ? next : undefined;
}

/**
 * The longest a part the clip has can wait: an In or Out still plays whole, with the other one whole
 * too, and a Loop still starts, a `frame` before the clip ends.
 */
export function longestDelay(
  { duration, motion }: Moving,
  part: MotionPart,
  frame: Micros,
): Micros {
  if (part === "loop") return Math.max(0, duration - frame);
  const { other } = SIDES[part];
  const beside = motion![other];
  // What was cut off on the other side is more room for the other part only.
  const taken = beside ? lengthOf(beside) - (motion!.cut?.[SIDES[other].cut] ?? 0) : 0;
  return Math.max(0, duration - taken - motion![part]!.duration);
}
