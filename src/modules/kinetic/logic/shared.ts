/** The animations that several text clips have in common. */
import type { Clip } from "@/modules/project";
import { animationsOf } from "../kinetic.change";
import type { SharedAnimation } from "../kinetic.types";

/**
 * Those every clip has, by id and time to play at, in the first clip's order; `others` says some were
 * left out.
 */
export function sharedAnimations(clips: readonly Clip[]): {
  shared: SharedAnimation[];
  others: boolean;
} {
  const [first] = clips;
  if (!first) return { shared: [], others: false };
  const shared = animationsOf(first).flatMap((animation) => {
    const entries = clips.flatMap((clip) => {
      const own = animationsOf(clip).find(
        ({ id, when }) => id === animation.id && when === animation.when,
      );
      return own ? [{ clip, animation: own }] : [];
    });
    return entries.length === clips.length ? [{ animation, entries }] : [];
  });
  const others = clips.some((clip) => animationsOf(clip).length > shared.length);
  return { shared, others };
}
