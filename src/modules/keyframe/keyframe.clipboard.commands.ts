import { z } from "zod";
import { CommandFailure, createId, defineCommand } from "@/core";
import {
  animationRef,
  checkKeyValue,
  clampToOwner,
  emptyTrack,
  invalidValue,
  requireKey,
  requireOwner,
  trackAt,
  type KeyEdit,
  type KeyRef,
} from "@/modules/animation";
import { projectRef, type Keyframe } from "@/modules/project";
import { OWNER_HELP, SMOOTH_HELP, keyRef, ownerId, time } from "./keyframe.guards";
import { keyframeRef } from "./keyframe.ref";
import type { CopiedKey } from "./keyframe.types";
import { writeSettled } from "./keyframe.write";
import { landKeys } from "./logic/land";

/** Copies keys to your own clipboard. Changes nothing in the project. */
export const copyKeys = defineCommand({
  id: "keyframe.copy",
  label: "Copy keyframes",
  description: `Copies keys, each { ownerId, path, keyId } (owner: ${OWNER_HELP}), with their values and curves, to your own clipboard, which only you can paste from (keyframe_paste). Keys of one field at the same time count once, the last one named. Fails with animation.owner_not_found or animation.key_not_found. Returns { copied }.`,
  undoable: false,
  input: z.object({ keys: z.array(keyRef).min(1) }),
  run(ctx, input) {
    const state = ctx.require(projectRef).store.getState();
    const animation = ctx.require(animationRef);
    const found = input.keys.map((ref) => ({
      ref,
      ...requireKey(requireOwner(animation, state, ref.ownerId), ref),
    }));
    const first = Math.min(...found.map(({ key }) => key.t));
    // Keyed by field and time: a key named twice, or on both halves of a split clip, is one (the last).
    const copied = new Map<string, CopiedKey>();
    for (const { ref, key, track } of found) {
      const next = track.keys[track.keys.indexOf(key) + 1];
      copied.set(`${ref.path} ${key.t - first}`, {
        path: ref.path,
        blend: track.blend,
        offset: key.t - first,
        value: key.value,
        ...(next && { next: next.value }),
        ...(key.ease && { ease: key.ease }),
        ...(key.smooth && { smooth: key.smooth }),
      });
    }
    const keys = [...copied.values()];
    ctx.require(keyframeRef).clipboard.set(ctx.actor, { keys });
    return { copied: keys.length };
  },
});

/** Pastes the copied keys onto owners, on the fields they have in common or on the one named. */
export const pasteKeys = defineCommand({
  id: "keyframe.paste",
  label: "Paste keyframes",
  description: `Pastes what you copied (keyframe_copy) onto "ownerIds" (each ${OWNER_HELP}), one or more: the earliest copied key goes at "at" (a timeline time, microseconds; brought into the owner), the others keep their spacing on each owner's own time. Each goes on the field it was copied from, or, with "path", all on that field: then they must be copies of one field, and "path" of the same "blend" (a number's keys on another number). Only fields the owner can key are pasted; a key on the same frame is replaced. ${SMOOTH_HELP} Fails with keyframe.clipboard_empty, keyframe.many_fields ("path" with copies of several fields), animation.owner_not_found, animation.invalid_value (a field of another "blend", or that can't hold a copied value), or keyframe.no_target when none of them takes any key (keyframe_list_fields lists what each can), changing nothing. Returns { pasted, keys }: how many keys were written, and which, each { ownerId, path, keyId }.`,
  undoable: true,
  input: z.object({
    at: time,
    ownerIds: z.array(ownerId).min(1),
    path: z.string().optional().describe("The field to paste onto; without it, the copied ones"),
  }),
  async run(ctx, input) {
    const copied = ctx.require(keyframeRef).clipboard.get(ctx.actor);
    if (!copied) {
      throw new CommandFailure("keyframe.clipboard_empty", "No keyframes have been copied.");
    }
    const paths = new Set(copied.keys.map((k) => k.path));
    if (input.path !== undefined && paths.size > 1) {
      throw new CommandFailure(
        "keyframe.many_fields",
        "The copied keys are of several fields: copy keys of one field to paste them on another",
      );
    }
    const state = ctx.require(projectRef).store.getState();
    const animation = ctx.require(animationRef);
    const edits: KeyEdit[] = [];
    const pasted: KeyRef[] = [];
    for (const id of new Set(input.ownerIds)) {
      const owner = requireOwner(animation, state, id);
      const base = owner.toKeyTime(clampToOwner(owner, input.at));
      const edit: KeyEdit = { ownerId: id, tracks: {} };
      for (const from of paths) {
        const path = input.path ?? from;
        const field = animation.field(owner, path);
        if (!field) continue;
        const own = copied.keys.filter((k) => k.path === from);
        const other = own.find(({ blend }) => blend !== field.blend);
        if (other) {
          throw invalidValue(path, `takes ${field.blend} keys, not ${other.blend}`, {
            ownerId: id,
          });
        }
        const added: Keyframe[] = own.map((k) => ({
          id: createId("key"),
          t: base + k.offset,
          value: checkKeyValue(field, k.value, { ownerId: id }),
          ...(k.ease && { ease: k.ease }),
          ...(k.smooth && { smooth: k.smooth }),
        }));
        const copiedFrom = own.flatMap(({ value, next }, i) =>
          next === undefined ? [] : [{ id: added[i]!.id, from: value, to: next }],
        );
        const existing = trackAt(owner, path) ?? emptyTrack(field);
        edit.tracks[path] = landKeys(owner, existing, added, copiedFrom);
        pasted.push(...added.map((key) => ({ ownerId: id, path, keyId: key.id })));
      }
      if (Object.keys(edit.tracks).length > 0) edits.push(edit);
    }
    if (edits.length === 0) {
      throw new CommandFailure(
        "keyframe.no_target",
        "The copied keys don't fit there: none of the targets has a value they animate.",
      );
    }
    await writeSettled(ctx, edits);
    return { pasted: pasted.length, keys: pasted };
  },
});
