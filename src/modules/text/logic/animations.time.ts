/** When the animations of a text play: from the clip's start, shrunk when they don't fit in it. */
import type { Micros } from "@/core";
import type { MotionSpan } from "@/modules/project";
import type { TextAnimation, TextCut, TextEdgeAnimation } from "../text.animation.types";
import { cutOf, MOMENTS } from "./animations.moments";

const isEdge = (animation: TextAnimation): animation is TextEdgeAnimation =>
  MOMENTS[animation.when].spare !== undefined;

/** The most time a split cut off any of these, on each side. */
function longestCut(edges: readonly TextEdgeAnimation[]): TextCut {
  const cuts = edges.map(cutOf);
  return {
    before: Math.max(0, ...cuts.map(({ before }) => before)),
    after: Math.max(0, ...cuts.map(({ after }) => after)),
  };
}

/** The room the starts and ends that are on have in a clip, what was cut off it included, and what they need. */
function roomOf(list: readonly TextAnimation[], duration: Micros) {
  const edges = list.filter(isEdge).filter(({ off }) => !off);
  const cut = longestCut(edges);
  const longest = (when: TextEdgeAnimation["when"]) =>
    Math.max(0, ...edges.filter((e) => e.when === when).map((e) => e.delay + e.duration));
  const needed = longest("start") + longest("end");
  return { edges, cut, room: cut.before + duration + cut.after, needed };
}

/**
 * When each animation plays, from the clip's start: outside the clip for what a split cut off. When the
 * longest start and the longest end don't fit with their waits, all of them shrink alike; one that is off
 * takes no room. A loop plays the whole clip.
 */
export function animationSpans(
  list: readonly TextAnimation[],
  duration: Micros,
): Map<string, MotionSpan> {
  const { room, needed } = roomOf(list, duration);
  // Down, so that the two sides together never take more than the room.
  const fit = (time: Micros) => (needed > room ? Math.floor((time * room) / needed) : time);
  return new Map(
    list.map((animation) => [animation.id, MOMENTS[animation.when].span(animation, duration, fit)]),
  );
}

/**
 * The list with room for all of it in a clip this long, made in the `cut` that moves nothing. A half can
 * lose the animation whose `cut` made the room the others play in; without it they would shrink.
 */
export function withRoom(list: readonly TextAnimation[], duration: Micros): TextAnimation[] {
  const { edges, cut, room, needed } = roomOf(list, duration);
  const holder = needed > room ? edges[0] : undefined;
  if (!holder) return [...list];
  const spare = MOMENTS[holder.when].spare!;
  const roomier = { ...cutOf(holder), [spare]: cut[spare] + needed - room };
  return list.map((animation) => (animation === holder ? { ...holder, cut: roomier } : animation));
}
