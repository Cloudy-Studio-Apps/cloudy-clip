/** MOMENTS: what each time to play at does. When it is, what a split keeps of it, and the values it gives. */
import { patched, type Micros } from "@/core";
import {
  easeProgress,
  edgeValue,
  loopValue,
  MOTION_FIELDS,
  type MotionSpan,
} from "@/modules/project";
import type {
  Moment,
  PieceTime,
  TextChannel,
  TextCut,
  TextEdgeAnimation,
  TextField,
  TextLoopAnimation,
  TextLoopChannel,
  TextWhen,
} from "../text.animation.types";
import { textConfig } from "../text.config";
import { loopShare, pieceSpan } from "./animations.pace";

const { x, y, scale, rotation, opacity } = MOTION_FIELDS;

/** What each value is when nothing moves it, and how two movements of it join. */
export const TEXT_FIELDS: Record<TextField, typeof x> = {
  x,
  y,
  scale,
  rotation,
  opacity,
  spread: x,
};

/** What a split cut off an animation. */
export const cutOf = ({ cut }: TextEdgeAnimation): TextCut => cut ?? { before: 0, after: 0 };

/** An animation as long as it played, with what is cut off it. */
const kept = (
  animation: TextEdgeAnimation,
  { from, to }: MotionSpan,
  delay: Micros,
  cut: TextCut,
): TextEdgeAnimation =>
  patched(animation, {
    delay,
    // One shrunk to nothing still needs a length.
    duration: Math.max(1, to - from),
    cut: cut.before > 0 || cut.after > 0 ? cut : null,
  });

/** What a start or an end gives, by how far from rest a piece is `progress` into its movement. */
const edgeValueBy =
  (awayAt: (progress: number) => number) =>
  (
    { overlap, ease }: TextEdgeAnimation,
    channel: TextChannel,
    { t, span, places, place }: PieceTime,
  ): number => {
    const { from, to } = pieceSpan(span, places, place, overlap);
    const passed = to > from ? (t - from) / (to - from) : Number(t >= from);
    return edgeValue(channel, TEXT_FIELDS[channel.field].rest, awayAt(easeProgress(ease, passed)));
  };

const start: Moment<TextEdgeAnimation, TextChannel> = {
  side: "before",
  span(animation, _duration, fit) {
    const { before } = cutOf(animation);
    const { delay, duration } = animation;
    return { from: fit(delay) - before, to: fit(delay + duration) - before };
  },
  // Its cursor stays a moment after the last letter.
  stay: (animation, { to }) => ({
    from: -cutOf(animation).before,
    to: animation.cursor ? to + textConfig.animations.cursor.after : to,
  }),
  left(animation, { span, at }) {
    const { before } = cutOf(animation);
    const after = Math.max(0, span.to - at);
    return kept(animation, span, span.from + before, { before, after });
  },
  right(animation, { span, at }) {
    const { before, after } = cutOf(animation);
    return kept(animation, span, span.from + before, { before: before + at, after });
  },
  value: edgeValueBy((progress) => 1 - progress),
};

const end: Moment<TextEdgeAnimation, TextChannel> = {
  side: "after",
  span(animation, length, fit) {
    const over = length + cutOf(animation).after;
    const { delay, duration } = animation;
    return { from: over - fit(delay + duration), to: over - fit(delay) };
  },
  stay: (animation, { from }, length) => ({ from, to: length + cutOf(animation).after }),
  left(animation, { span, duration, at }) {
    const { before, after } = cutOf(animation);
    const cut = { before, after: after + duration - at };
    return kept(animation, span, duration + after - span.to, cut);
  },
  right(animation, { span, duration, at }) {
    const { after } = cutOf(animation);
    const before = Math.max(0, at - span.from);
    return kept(animation, span, duration + after - span.to, { before, after });
  },
  value: edgeValueBy((progress) => progress),
};

const loop: Moment<TextLoopAnimation, TextLoopChannel> = {
  side: null,
  span: (_animation, duration) => ({ from: 0, to: duration }),
  stay: (_animation, span) => span,
  left: (animation) => animation,
  right: (animation, { at }) => ({ ...animation, delay: animation.delay - at }),
  value: (animation, channel, { t, places, place }) =>
    loopValue(channel, loopShare(animation, places, place, t)),
};

/** What a start, an end and a loop do. */
export const MOMENTS: Record<TextWhen, Moment> = { start, end, loop };
