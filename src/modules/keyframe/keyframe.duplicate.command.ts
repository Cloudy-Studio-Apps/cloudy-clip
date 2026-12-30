import { z } from "zod";
import { CommandFailure, createId, defineCommand } from "@/core";
import type { KeyRef } from "@/modules/animation";
import { segmentsOf, type Keyframe } from "@/modules/project";
import { OWNER_HELP, SMOOTH_HELP, keyRef } from "./keyframe.guards";
import { editSettled } from "./keyframe.write";
import { landKeys } from "./logic/land";
import { landsOnItself } from "./logic/moves";

/** Copies keys to another time on their own fields, without the clipboard. */
export const duplicateKeys = defineCommand({
  id: "keyframe.duplicate",
  label: "Duplicate keyframes",
  description: `Copies keys, each { ownerId, path, keyId } (owner: ${OWNER_HELP}), "delta" microseconds of timeline time later (earlier when negative), on the same owner and field, with their values and curves. The keys copied stay, and your clipboard (keyframe_copy) isn't touched. A copy replaces any other key within half a frame of where it lands, one of the copied keys included, and copies may end up outside their owner. A key named twice is copied once. ${SMOOTH_HELP} Fails with keyframe.same_place when "delta" is 0 or so small that a copy lands within half a frame of its own key, animation.owner_not_found or animation.key_not_found, changing nothing. Returns { keys }, the copies, each { ownerId, path, keyId }.`,
  undoable: true,
  input: z.object({ keys: z.array(keyRef).min(1), delta: z.number().int() }),
  async run(ctx, { keys, delta }) {
    const copies: KeyRef[] = [];
    await editSettled(ctx, keys, ({ owner, path, track, picked }) => {
      const ids = new Map(picked.map((key) => [key.id, createId("key")]));
      const added = picked.map((key): Keyframe => ({
        ...key,
        id: ids.get(key.id)!,
        t: owner.toKeyTime(owner.toTimeline(key.t) + delta),
      }));
      // There a copy would replace its own key, which is a move.
      if (picked.some((key) => landsOnItself({ owner, key }, delta))) {
        throw new CommandFailure(
          "keyframe.same_place",
          "Put the playhead inside the clip, away from the first of these keys, then duplicate them",
        );
      }
      copies.push(...added.map(({ id }) => ({ ownerId: owner.id, path, keyId: id })));
      const from = segmentsOf(track).flatMap((segment) => {
        const id = ids.get(segment.id);
        return id ? [{ ...segment, id }] : [];
      });
      return landKeys(owner, track, added, from);
    });
    return { keys: copies };
  },
});
