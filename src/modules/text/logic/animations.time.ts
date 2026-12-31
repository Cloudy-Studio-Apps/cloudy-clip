/** When the animations of a text play: from the clip's start, shrunk when they don't fit in it. */
import type { Micros } from "@/core";
import type { MotionSpan } from "@/modules/project";
import type { TextAnimation, TextCut, TextEdgeAnimation } from "../text.animation.types";
import { cutOf, MOMENTS } from "./animations.moments";

/** Whether an animation takes room from an end of the clip: only those have a `cut`. */
const takesRoom = (animation: TextAnimation): animation is TextEdgeAnimation =>
  MOMENTS[animation.when].side !== null;

/**
 * What shrinks the starts and ends that are on the most: the time it has, and the time it needs. Each has
 * to fit alone, and each start with each end. What a split cut off is room only for the animation it was
 * cut from.
 */
function tightest(list: readonly TextAnimation[], duration: Micros) {
  const edges = list.filter(takesRoom).filter(({ off }) => !off);
  const lengthOf = ({ delay, duration }: TextEdgeAnimation) => delay + duration;
  const at = (side: keyof TextCut) => edges.filter(({ when }) => MOMENTS[when].side === side);
  const fits = [
    ...edges.map((edge) => {
      const { before, after } = cutOf(edge);
      return { room: before + duration + after, needed: lengthOf(edge) };
    }),
    ...at("before").flatMap((start) =>
      at("after").map((end) => ({
        room: cutOf(start).before + duration + cutOf(end).after,
        needed: lengthOf(start) + lengthOf(end),
      })),
    ),
  ];
  return fits.reduce((a, b) => (b.room / b.needed < a.room / a.needed ? b : a), {
    room: 1,
    needed: 1,
  });
}

/**
 * When each animation plays, from the clip's start: outside the clip for what a split cut off. When the
 * starts and ends don't fit with their waits, all of them shrink alike; one that is off takes no room. A
 * loop plays the whole clip.
 */
export function animationSpans(
  list: readonly TextAnimation[],
  duration: Micros,
): Map<string, MotionSpan> {
  const { room, needed } = tightest(list, duration);
  // Down, so that a start and an end together never take more than the room.
  const fit = (time: Micros) => Math.floor((time * room) / needed);
  return new Map(
    list.map((animation) => [animation.id, MOMENTS[animation.when].span(animation, duration, fit)]),
  );
}
