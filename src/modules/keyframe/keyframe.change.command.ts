import { z } from "zod";
import { CommandFailure, defineCommand } from "@/core";
import { invalidValue } from "@/modules/animation";
import { setEase } from "./keyframe.ease.commands";
import { moveKeys, setKeyValues } from "./keyframe.edit.commands";
import {
  EASE_HELP,
  LAST_EASE_HELP,
  OWNER_HELP,
  keyRef,
  keyValue,
  presetOrEase,
} from "./keyframe.guards";
import { refId } from "./logic/picking";

/** Changes the time, the value and the curve of keys together. */
export const changeKeys = defineCommand({
  id: "keyframe.change",
  label: "Change keyframes",
  description: `Changes keys, each { ownerId, path, keyId } (owner: ${OWNER_HELP}), in one step; give at least one of "delta", "value" and "ease". "delta" moves them all by that many microseconds of timeline time, as keyframe_move does: a key stops at the edge of its owner and replaces a key not among "keys" that it lands on. "value" is the new value of them all, what keyframe_set takes, so they must be of one field ("path"), on one owner or several. "ease" is the curve from a key to the next: ${EASE_HELP}. It goes to "easeKeys" when given, else to "keys". ${LAST_EASE_HELP} The curve is set before the keys move and change value, so one that goes far past its two values keeps its size. Fails with animation.invalid_value (nothing to change, a value the field can't take, or a "value" curve on a field that isn't a number), keyframe.many_fields (a value for keys of several fields), keyframe.unknown_curve (no preset has that id), animation.owner_not_found, animation.key_not_found or animation.not_keyable (a value for a field that can't be keyed any more), changing nothing. Returns { changed }, how many keys were asked to change, each counted once.`,
  undoable: true,
  input: z.object({
    keys: z.array(keyRef).min(1),
    delta: z.number().int().optional().describe("Microseconds; 0 is the same as none"),
    value: keyValue.optional(),
    ease: presetOrEase.optional(),
    easeKeys: z.array(keyRef).min(1).optional().describe('The keys "ease" is for'),
  }),
  async run(ctx, { keys, delta, value, ease, easeKeys = keys }) {
    if (!delta && value === undefined && ease === undefined) {
      throw invalidValue(keys[0]!.path, "needs a delta, a value or an ease to change");
    }
    if (value !== undefined && new Set(keys.map(({ path }) => path)).size > 1) {
      throw new CommandFailure(
        "keyframe.many_fields",
        "One value can't go to keys of several fields: pick keys of one field",
      );
    }
    const changed = new Set<string>();
    // First, while every key is there: one that moves may replace another.
    if (ease !== undefined) {
      await ctx.execute(setEase, { changes: easeKeys.map((key) => ({ key, ease })) });
      easeKeys.forEach((key) => changed.add(refId(key)));
    }
    if (delta || value !== undefined) {
      const refs = keys.map((key) => ({ ...key, value }));
      // Not a move by 0, which brings keys outside their owner to its edge.
      if (delta) await ctx.execute(moveKeys, { keys: refs, delta });
      else await ctx.execute(setKeyValues, { keys: refs });
      keys.forEach((key) => changed.add(refId(key)));
    }
    return { changed: changed.size };
  },
});
