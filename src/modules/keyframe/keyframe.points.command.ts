import { z } from "zod";
import { CommandFailure, defineCommand } from "@/core";
import { editKeys, reachAt, type KeyRef } from "@/modules/animation";
import { withPoints } from "@/modules/project";
import { OWNER_HELP, keyRef } from "./keyframe.guards";

/** Turns a bounce or an elastic between two keys into ordinary keys that move the same. */
export const toPoints = defineCommand({
  id: "keyframe.toPoints",
  label: "Turn a curve into keyframes",
  description: `Makes the way from keys, each { ownerId, path, keyId } (owner: ${OWNER_HELP}), to the next one out of ordinary keys, when its curve is one that keyframe_set can't cut without changing the motion: "bounce" gets a key at each touch and each top and plays the same, "elastic" one at each turn of its larger swings and plays close to it (the first rise is the furthest off, about a tenth of the move, or a sixth where the field's limit cuts it). Then each key can be moved on its own. The keys named keep their time and value and take the first part of the curve; the next ones aren't touched. New keys sit where the curve touches or turns, not on whole frames, and stay in the field's range. One within half a frame of the key beside it is left out. Keys whose way on has another curve are skipped, and so are fields whose values jump ("step"). Fails with animation.owner_not_found, animation.key_not_found, or keyframe.nothing_to_split when no key is added, changing nothing. Returns { keys }, the new ones, each { ownerId, path, keyId }.`,
  undoable: true,
  input: z.object({ keys: z.array(keyRef).min(1) }),
  async run(ctx, { keys }) {
    const made: KeyRef[] = [];
    await editKeys(ctx, keys, ({ owner, path, track, picked }) =>
      picked.reduce((now, { id }) => {
        const split = withPoints(now, id, (t) => reachAt(owner, t));
        if (!split) return now;
        made.push(...split.added.map((keyId) => ({ ownerId: owner.id, path, keyId })));
        return split.track;
      }, track),
    );
    if (made.length === 0) {
      throw new CommandFailure(
        "keyframe.nothing_to_split",
        "No points to add: only Bounce and Elastic turn into points, between keys with room for them.",
      );
    }
    return { keys: made };
  },
});
