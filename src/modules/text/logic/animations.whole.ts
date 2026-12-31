/** The animations of texts whose clips are cut or joined by their words. */
import { createId, patched } from "@/core";
import type { TextAnimation } from "../text.animation.types";
import { textConfig } from "../text.config";
import { MOMENTS } from "./animations.moments";
import { readAnimations } from "./animations.schema";

/** Whether it plays as the clip ends. */
const leaves = ({ when }: TextAnimation) => MOMENTS[when].side === "after";

/** Animations without what a split cut off them. */
const uncut = (list: readonly TextAnimation[]) =>
  list.map((animation) =>
    animation.when === "loop" ? animation : patched(animation, { cut: null }),
  );

/** The animations of a text for each part of its words, cut in two: all play whole in both. */
export const wholeAnimations = (list: unknown): TextAnimation[] => uncut(readAnimations(list));

/** The animations of two texts whose words become one: how the first comes in and loops, and how the last goes. */
export function joinedAnimations(first: unknown, last: unknown): TextAnimation[] {
  const kept = readAnimations(first).filter((animation) => !leaves(animation));
  const ids = new Set(kept.map(({ id }) => id));
  // Clips an animation was added to together share its id, and one list can't have it twice.
  const ends = readAnimations(last)
    .filter(leaves)
    .map((end) => (ids.has(end.id) ? { ...end, id: createId("textanim") } : end));
  return uncut([...kept, ...ends].slice(0, textConfig.animations.most));
}
