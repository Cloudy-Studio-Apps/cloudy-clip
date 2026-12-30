import { z } from "zod";
import { CommandFailure, defineCommand } from "@/core";
import { reachAt, type KeyRef, type PickedKeys } from "@/modules/animation";
import { EASE_KINDS, withPoints } from "@/modules/project";
import { OWNER_HELP, keyRef } from "./keyframe.guards";
import { editSettled } from "./keyframe.write";

/** Said where there is no room for a point. */
export const TOO_CLOSE = "These keys are too close for a point between them.";

/** Turns a bounce or an elastic between two keys into ordinary keys that move the same. */
export const toPoints = defineCommand({
  id: "keyframe.toPoints",
  label: "Turn a curve into keyframes",
  description: `Makes the way from keys, each { ownerId, path, keyId } (owner: ${OWNER_HELP}), to the next one out of ordinary keys, when its curve is one that keyframe_set can't cut without changing the motion: "bounce" gets a key at each touch and each top and plays the same, "elastic" one at each turn of its larger swings and plays close to it (the first rise is the furthest off, about a tenth of the move, a sixth where a number's limit cuts it, or a third where a color or shape stops at its limit). Then each key can be moved on its own. The keys named keep their time and value and take the first part of the curve; the next ones keep theirs. Either loses its "smooth" when the value comes in and leaves at different speeds after this; between two equal values, where nothing moves, it can keep it. New keys sit where the curve touches or turns, not on whole frames, and stay in the field's range. One within half a frame of the key beside it is left out. Keys whose way on has another curve are skipped, and so are fields whose values jump ("step"). Fails with animation.owner_not_found, animation.key_not_found, or keyframe.nothing_to_split when no key is added, changing nothing. Returns { keys }, the new ones, each { ownerId, path, keyId }.`,
  undoable: true,
  input: z.object({ keys: z.array(keyRef).min(1) }),
  async run(ctx, { keys }) {
    const made: KeyRef[] = [];
    let hadPoints = false;
    const split = ({ owner, path, track, picked }: PickedKeys) =>
      picked.reduce((now, { id }) => {
        const points = withPoints(now, id, (t) => reachAt(owner, t));
        if (!points) {
          const { ease } = now.keys.slice(0, -1).find((key) => key.id === id) ?? {};
          hadPoints ||= now.blend !== "step" && !!ease && !!EASE_KINDS[ease.kind].points;
          return now;
        }
        made.push(...points.added.map((keyId) => ({ ownerId: owner.id, path, keyId })));
        return points.track;
      }, track);
    await editSettled(ctx, keys, split, { shapes: true });
    if (made.length === 0) {
      throw new CommandFailure(
        "keyframe.nothing_to_split",
        hadPoints ? TOO_CLOSE : "No points to add: only Bounce and Elastic turn into points.",
      );
    }
    return { keys: made };
  },
});
