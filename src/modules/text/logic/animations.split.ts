/** What the halves of a split text clip keep of its animations. */
import type { TextAnimation, SplitCut } from "../text.animation.types";
import { MOMENTS } from "./animations.moments";
import { readAnimations } from "./animations.schema";
import { animationSpans, withRoom } from "./animations.time";

/**
 * The animations of each half of a clip split `at` after its start, so every frame looks as before: those
 * that still play or wait in it, at the length they played. An entry that can't be read stays behind.
 */
export function splitAnimations(
  list: readonly TextAnimation[],
  { duration, at }: SplitCut,
): { left: TextAnimation[]; right: TextAnimation[] } {
  const read = readAnimations(list);
  const spans = animationSpans(read, duration);
  const left: TextAnimation[] = [];
  const right: TextAnimation[] = [];
  for (const animation of read) {
    const moment = MOMENTS[animation.when];
    const cut = { duration, at, span: spans.get(animation.id)! };
    const { from, to } = moment.stay(animation, cut.span, duration);
    if (from < at) left.push(moment.left(animation, cut));
    if (to > at) right.push(moment.right(animation, cut));
  }
  return { left: withRoom(left, at), right: withRoom(right, duration - at) };
}
