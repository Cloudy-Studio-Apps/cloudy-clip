/** The animations of texts whose clips are cut or joined by their words. */
import { createId, patched } from "@/core";
import type { TextAnimation } from "../text.animation.types";
import { textConfig } from "../text.config";
import { MOMENTS } from "./animations.moments";
import { readAnimations } from "./animations.schema";

/** Whether it plays as the clip ends. */
const leaves = ({ when }: TextAnimation) => MOMENTS[when].side === "after";

/** The animations of two texts made one: how the first comes in and loops, and how the last goes. */
function joined(first: unknown, last: unknown): TextAnimation[] {
  const kept = readAnimations(first).filter((animation) => !leaves(animation));
  const ids = new Set(kept.map(({ id }) => id));
  // Clips an animation was added to together share its id, and one list can't have it twice.
  const ends = readAnimations(last)
    .filter(leaves)
    .map((end) => (ids.has(end.id) ? { ...end, id: createId("textanim") } : end));
  return [...kept, ...ends].slice(0, textConfig.animations.most);
}

/**
 * The animations of words that come from two texts, or from one (`first` and `last` the same list): all
 * play whole, so none has a `cut`.
 */
export function wholeAnimations(first: unknown, last: unknown): TextAnimation[] {
  const all = first === last ? readAnimations(first) : joined(first, last);
  return all.map((animation) =>
    animation.when === "loop" ? animation : patched(animation, { cut: null }),
  );
}
