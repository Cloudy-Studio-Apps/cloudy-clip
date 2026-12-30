import { z } from "zod";
import { CommandFailure, defineCommand } from "@/core";
import { animationRef, invalidValue, requireKey, requireOwner } from "@/modules/animation";
import { projectRef } from "@/modules/project";
import { setEase } from "./keyframe.ease.commands";
import { moveKeys, setKeyValues } from "./keyframe.edit.commands";
import {
  EASE_HELP,
  LAST_EASE_HELP,
  OWNER_HELP,
  SMOOTH_HELP,
  askedEase,
  keyRef,
  keyValue,
  presetOrEase,
} from "./keyframe.guards";
import { findKey, refId } from "./logic/picking";

/** Changes the time, the value and the curve of keys together. */
export const changeKeys = defineCommand({
  id: "keyframe.change",
  label: "Change keyframes",
  description: `Changes keys, each { ownerId, path, keyId } (owner: ${OWNER_HELP}), in one step; give at least one of "delta", "value" and "ease", for all or on a key. "delta" moves them all by that many microseconds of timeline time, as keyframe_move does: a key inside its owner stops at the edge, one already outside moves as it is, and each replaces a key not among "keys" that it lands on. "value" is the new value of them all, what keyframe_set takes, so they must be of one field ("path"), on one owner or several; a key with a "value" of its own takes that one instead, whatever its field. "ease" is the curve from a key to the next: ${EASE_HELP}. It goes to "easeKeys" when given, else to "keys"; one of "easeKeys" with an "ease" of its own takes that one instead. ${LAST_EASE_HELP} The curves given here are set last and never turned; one for a key that a moved key replaced is left out. ${SMOOTH_HELP} Fails with animation.invalid_value (nothing to change, a value the field can't take, or a "value" curve on a field that isn't a number), keyframe.many_fields (one value for keys of several fields), keyframe.unknown_curve (no curve has that id), animation.owner_not_found, animation.key_not_found or animation.not_keyable (a value for a field that can't be keyed any more), changing nothing. Returns { changed }, how many keys were asked to change, each counted once.`,
  undoable: true,
  input: z.object({
    keys: z.array(keyRef.extend({ value: keyValue.optional() })).min(1),
    delta: z.number().int().optional().describe("Microseconds; 0 is the same as none"),
    value: keyValue.optional(),
    ease: presetOrEase.optional(),
    easeKeys: z
      .array(keyRef.extend({ ease: presetOrEase.optional() }))
      .min(1)
      .optional()
      .describe('The keys "ease" is for'),
  }),
  async run(ctx, { keys, delta, value, ease, easeKeys }) {
    const refs = keys.map((key) => ({ ...key, value: key.value ?? value }));
    const valued = refs.filter((ref) => ref.value !== undefined);
    // Checked now: `setEase` never sees a key that the move replaces.
    const eased = (easeKeys ?? keys.map((key) => ({ ...key, ease: undefined }))).flatMap(
      ({ ownerId, path, keyId, ease: own }) => {
        const curve = askedEase(ctx, own ?? ease);
        return curve ? [{ key: { ownerId, path, keyId }, ease: curve }] : [];
      },
    );
    if (!delta && valued.length === 0 && eased.length === 0) {
      throw invalidValue(keys[0]!.path, "needs a delta, a value or an ease to change");
    }
    const sharing = value === undefined ? [] : keys.filter((key) => key.value === undefined);
    if (new Set(sharing.map(({ path }) => path)).size > 1) {
      throw new CommandFailure(
        "keyframe.many_fields",
        "One value can't go to keys of several fields: pick keys of one field",
      );
    }
    const animation = ctx.require(animationRef);
    const { store } = ctx.require(projectRef);
    const ownerOf = (id: string) => animation.owner(store.getState(), id);
    for (const ref of [...keys, ...eased.map(({ key }) => key)]) {
      requireKey(requireOwner(animation, store.getState(), ref.ownerId), ref);
    }
    // Without a delta there is nothing to move.
    const edited = delta ? refs : valued;
    if (delta) await ctx.execute(moveKeys, { keys: refs, delta });
    else if (valued.length > 0) await ctx.execute(setKeyValues, { keys: valued });
    // Last, since an edit of time or value fits the curves it finds to the new values.
    const changes = eased.filter(({ key }) => findKey(ownerOf, key));
    if (changes.length > 0) await ctx.execute(setEase, { changes });
    return { changed: new Set([...edited, ...eased.map(({ key }) => key)].map(refId)).size };
  },
});
