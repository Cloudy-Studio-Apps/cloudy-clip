/** Whether a row's value differs between clips, and from the preset's own. */
import { deepEqual } from "@/core";
import type { TextAnimation } from "@/modules/text";
import type { SharedAnimation } from "../kinetic.types";

/** `mixed`: the clips differ. `changed`: one of them isn't at its preset's own value, when there is one. */
export function statusOf(
  read: (animation: TextAnimation) => unknown,
  { animation, entries }: SharedAnimation,
  own: readonly (TextAnimation | undefined)[],
): { mixed: boolean; changed: boolean } {
  return {
    mixed: entries.some((entry) => !deepEqual(read(entry.animation), read(animation))),
    changed: entries.some((entry, i) => {
      const base = own[i];
      return base !== undefined && !deepEqual(read(entry.animation), read(base));
    }),
  };
}
