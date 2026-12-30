/** When a clip's In and Out play, and what a split, a freeze and a join keep of its motion. */
import type { Micros } from "@/core";
import type { Clip, ClipMotion, EdgeBlock, MotionSpan, ProjectState } from "../project.types";
import { junctionPlays } from "./junctions";

type Moving = Pick<Clip, "duration" | "motion">;

const lengthOf = (block: EdgeBlock | undefined) => (block ? block.delay + block.duration : 0);

/**
 * When each part plays, in time from the clip's start: outside the clip for what a split cut off
 * (`cut`). When In and Out don't fit with their waits, both shrink in proportion. A junction isn't
 * looked at: `motionAt` does.
 */
export function motionSpans({ duration, motion }: Moving): { in?: MotionSpan; out?: MotionSpan } {
  const enter = motion?.in;
  const leave = motion?.out;
  const { before = 0, after = 0 } = motion?.cut ?? {};
  const length = motion?.held ? 0 : duration;
  const whole = before + length + after;
  const shrink = Math.min(1, whole / (lengthOf(enter) + lengthOf(leave)));
  const fit = (time: Micros) => Math.round(time * shrink);
  const end = length + after;
  const leaves = end - fit(lengthOf(leave));
  return {
    ...(enter && {
      in: {
        from: fit(enter.delay) - before,
        // Rounding both could make them cross by a microsecond.
        to: Math.min(fit(lengthOf(enter)) - before, leaves),
      },
    }),
    ...(leave && { out: { from: leaves, to: end - fit(leave.delay) } }),
  };
}

/** The side of a junction a clip is on when the junction takes the place of its In or Out. */
const SIDES = { in: "rightClipId", out: "leftClipId" } as const;

/** Whether a junction that plays brings the clip in, or takes it out, instead of that part. */
export function isJoined(state: ProjectState, clip: Clip, part: "in" | "out"): boolean {
  if (clip.motion?.held) return false;
  return Object.values(state.junctions).some(
    (junction) => junction[SIDES[part]] === clip.id && junctionPlays(state, junction),
  );
}

/**
 * The motion a piece of a clip keeps, `from` to `to` after its start, so the picture stays the same on every
 * frame. In and Out are on every piece they play in, their waits included, with the time cut off in `cut`.
 * Their lengths are written as they play, shrunk or not. A part that a junction replaces stays only on the piece
 * next to it, and whole, to play once the junction goes. The Loop goes on where it was, the turns it counts
 * included. Undefined when nothing is left.
 */
function pieceOf(
  state: ProjectState,
  clip: Clip & { motion: ClipMotion },
  from: Micros,
  to: Micros,
): ClipMotion | undefined {
  const { motion, duration } = clip;
  if (motion.held) return motion;
  const spans = motionSpans(clip);
  const { before = 0, after = 0 } = motion.cut ?? {};
  const end = duration + after;
  const played = (block: EdgeBlock, { from, to }: MotionSpan, delay: Micros): EdgeBlock => ({
    ...block,
    // One shrunk to nothing still needs a length.
    duration: Math.max(1, to - from),
    delay,
  });
  const enter = motion.in && played(motion.in, spans.in!, spans.in!.from + before);
  const leave = motion.out && played(motion.out, spans.out!, end - spans.out!.to);

  const joined = { in: isJoined(state, clip, "in"), out: isJoined(state, clip, "out") };

  const enters = enter && spans.in!.to > from && !(from > 0 && joined.in);
  const leaves = leave && spans.out!.from < to && !(to < duration && joined.out);
  // What was cut off before a replaced part goes too, unless the other part needs it not to shrink.
  const starts = Math.min(
    enters && (!joined.in || leaves) ? -before : from,
    leaves && !joined.out ? spans.out!.from : from,
  );
  const ends = Math.max(
    enters && !joined.in ? spans.in!.to : to,
    leaves && (!joined.out || enters) ? end : to,
  );
  const cut = {
    before: starts < from ? from + before : 0,
    after: ends > to ? end - to : 0,
  };
  const kept: ClipMotion = {
    ...(enters && { in: enter }),
    ...(leaves && { out: leave }),
    ...((cut.before > 0 || cut.after > 0) && { cut }),
    ...(motion.loop && { loop: { ...motion.loop, delay: motion.loop.delay - from } }),
  };
  return Object.keys(kept).length > 0 ? kept : undefined;
}

/** What each half of a clip split `offset` after its start keeps of its motion. */
export function splitMotion(
  state: ProjectState,
  clip: Clip,
  offset: Micros,
): { left?: ClipMotion; right?: ClipMotion } {
  const { motion, duration } = clip;
  if (!motion) return {};
  const left = pieceOf(state, { ...clip, motion }, 0, offset);
  const right = pieceOf(state, { ...clip, motion }, offset, duration);
  return { ...(left && { left }), ...(right && { right }) };
}

/** The motion that stands where the clip's is `offset` after its start, or undefined when it has none there. */
export function heldMotion(
  state: ProjectState,
  clip: Clip,
  offset: Micros,
): ClipMotion | undefined {
  const { motion } = clip;
  const kept = motion && pieceOf(state, { ...clip, motion }, offset, offset);
  return kept && { ...kept, held: true };
}

/**
 * The motion of two clips made one: how the first enters and loops and how the last leaves, with what
 * was cut off on the outer sides.
 */
export function joinMotion(
  first: ClipMotion | undefined,
  last: ClipMotion | undefined,
): ClipMotion | undefined {
  const cut = { before: first?.cut?.before ?? 0, after: last?.cut?.after ?? 0 };
  const isCut = (first?.in || last?.out) && (cut.before > 0 || cut.after > 0);
  const joined: ClipMotion = {
    ...(first?.in && { in: first.in }),
    ...(last?.out && { out: last.out }),
    ...(isCut && { cut }),
    ...(first?.loop && { loop: first.loop }),
  };
  return Object.keys(joined).length > 0 ? joined : undefined;
}
