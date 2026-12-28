import { z } from "zod";
import { CommandFailure, defineCommand } from "@/core";
import { animationRef, editKeys, invalidValue, requireOwner, trackAt } from "@/modules/animation";
import { projectConfig, projectRef, type KeyTrack } from "@/modules/project";
import { OWNER_HELP, EASE_HELP, askedEase, keyRef, ownerId, presetOrEase } from "./keyframe.guards";
import type { KeySide } from "./keyframe.types";
import { refId } from "./logic/picking";
import { easeTrack } from "./logic/sides";

/** Sets how keys ease to the next key, or whether their handles stay in line. */
export const setEase = defineCommand({
  id: "keyframe.setEase",
  label: "Change keyframe curve",
  description: `Sets the curve of keys, each change { key: { ownerId, path, keyId }, ease?, smooth? } (owner: ${OWNER_HELP}). "ease" is how the value moves from that key to the next: ${EASE_HELP}. "smooth" keeps the handles on both sides of the key in line. Fails with animation.owner_not_found, animation.key_not_found, keyframe.unknown_curve (no preset has that id) or animation.invalid_value (neither ease nor smooth, or a "value" curve on a field that isn't a number), changing nothing. Returns { changed }.`,
  undoable: true,
  input: z.object({
    changes: z
      .array(
        z.object({
          key: keyRef,
          ease: presetOrEase.optional(),
          smooth: z.boolean().optional(),
        }),
      )
      .min(1),
  }),
  async run(ctx, { changes }) {
    const asked = new Map(changes.map((change) => [refId(change.key), change]));
    const refs = changes.map(({ key }) => key);
    await editKeys(ctx, refs, ({ owner, path, track, picked }) => {
      const chosen = new Set(picked);
      const keys = track.keys.map((key) => {
        if (!chosen.has(key)) return key;
        const place = { ownerId: owner.id, keyId: key.id };
        const change = asked.get(refId({ ...place, path }))!;
        if (change.ease === undefined && change.smooth === undefined) {
          throw invalidValue(path, "needs an ease or smooth", place);
        }
        const smooth = change.smooth ?? key.smooth;
        const ease = askedEase(change.ease) ?? key.ease;
        return {
          id: key.id,
          t: key.t,
          value: key.value,
          ...(ease && { ease }),
          ...(smooth && { smooth }),
        };
      });
      return { ...track, keys };
    });
    return { changed: changes.length };
  },
});

/** Eases into keys, out of them, or both. */
export const easeKeys = defineCommand({
  id: "keyframe.easeKeys",
  label: "Ease keyframes",
  description: `Makes the motion soft at keys, each { ownerId, path, keyId } (owner: ${OWNER_HELP}), on the "side" given: "in" slows down into the key (the end of the way from the key before), "out" starts slowly from it (the beginning of the way to the next key), "both" (the default) does the two. Only that half of the way changes, so what the other key does at its end stays; ease two neighbors on both sides with the default amount and an even way between them becomes the preset "ease". Between two equal values that shows nothing until one of them changes; a "value" curve there, which leaves and comes back, keeps its other side, and is the plain curve once both its sides are eased. "amount" is how much of the way the softness reaches over: 0 takes the easing off that side (with none on the other side either, the motion is even), ${projectConfig.ease.amount} is the usual, 1 is the strongest. The first key has no "in" side and the last no "out". A way that is a hold, bounce, elastic, spring, steps or a curve of several parts is replaced only when the key it starts from is among "keys"; otherwise it stays, so easing into a key never removes the hold, bounce or spring before it. One that is replaced starts from an even motion. Fields that jump between values ("step") have nothing to ease. Easing one side of a "smooth" key takes its "smooth" off when its handles are no longer in line. Easing "speed.rate" can change the clip's length. For a whole curve of your own use keyframe_set_ease. Fails with animation.owner_not_found, animation.key_not_found, or keyframe.nothing_to_ease when none of the keys has a way to ease, changing nothing. Returns { eased }, how many ways between two keys are now eased as asked, those that already were included.`,
  undoable: true,
  input: z.object({
    keys: z.array(keyRef).min(1),
    side: z
      .enum(["in", "out", "both"])
      .default("both")
      .describe("Into the key, out of it, or both"),
    amount: z.number().min(0).max(1).default(projectConfig.ease.amount).describe("0 to 1"),
  }),
  async run(ctx, { keys, side, amount }) {
    const sides: readonly KeySide[] = side === "both" ? ["in", "out"] : [side];
    let eased = 0;
    await editKeys(ctx, keys, ({ track, picked }) => {
      const made = easeTrack(track, new Set(picked.map(({ id }) => id)), sides, amount);
      eased += made.segments;
      return made.track;
    });
    if (eased === 0) {
      throw new CommandFailure(
        "keyframe.nothing_to_ease",
        "Nothing to ease here: a key needs another key beside it, and a hold, bounce or spring changes only with its own key selected.",
      );
    }
    return { eased };
  },
});

const loop = z.enum(["hold", "loop", "pingpong", "offset"]);

/** Sets what a field does before its first key and after its last one. */
export const setLoop = defineCommand({
  id: "keyframe.setLoop",
  label: "Set what happens outside the keyframes",
  description: `Sets what a field ("path") of an owner (${OWNER_HELP}) does "before" its first key and "after" its last one, each "hold" (keeps that key's value), "loop" (starts over), "pingpong" (plays back and forth) or "offset" (starts over from where the last lap ended, so it adds up; numbers only). Give one or both: a side left out stays as it is. Fails with animation.owner_not_found, animation.key_not_found when the field has no keys, keyframe.no_loop on a field that can't loop (speed, a volume line; "hold" always works), or animation.invalid_value with neither side, or with "offset" on a field that isn't a number, changing nothing. Returns { before, after } as they are now.`,
  undoable: true,
  input: z.object({
    ownerId,
    path: z.string(),
    before: loop.optional().describe("Before the first key"),
    after: loop.optional().describe("After the last key"),
  }),
  async run(ctx, input) {
    const { path } = input;
    const state = ctx.require(projectRef).store.getState();
    const animation = ctx.require(animationRef);
    const owner = requireOwner(animation, state, input.ownerId);
    const place = { ownerId: owner.id };
    if (!input.before && !input.after) {
      throw invalidValue(path, 'needs "before", "after" or both', place);
    }
    const track = trackAt(owner, path);
    if (!track) {
      throw new CommandFailure(
        "animation.key_not_found",
        `"${path}" has no keys on "${owner.id}": add them with keyframe_set first`,
        { ...place, path },
      );
    }
    const loops = animation.field(owner, path)?.loops !== false;
    const next: KeyTrack = { ...track };
    for (const side of ["before", "after"] as const) {
      const kind = input[side];
      if (!kind) continue;
      if (kind === "hold") {
        delete next[side];
        continue;
      }
      if (!loops) {
        throw new CommandFailure("keyframe.no_loop", `"${path}" can't loop, only hold`, {
          ...place,
          path,
        });
      }
      if (kind === "offset" && track.blend !== "number") {
        throw invalidValue(path, 'can\'t add up: "offset" is for numbers only', place);
      }
      next[side] = kind;
    }
    await animation.write(ctx, [{ ownerId: owner.id, tracks: { [path]: next } }]);
    return { before: next.before ?? "hold", after: next.after ?? "hold" };
  },
});
