import { z } from "zod";
import { CommandFailure, createId, defineCommand } from "@/core";
import {
  animationRef,
  checkKeyValue,
  clampToOwner,
  emptyTrack,
  requireKey,
  requireOwner,
  toleranceAt,
  trackAt,
  type KeyEdit,
} from "@/modules/animation";
import { projectRef, reshape, segmentsOf, type Keyframe } from "@/modules/project";
import { OWNER_HELP, keyRef, ownerId, time } from "./keyframe.guards";
import { keyframeRef } from "./keyframe.ref";
import type { CopiedKey } from "./keyframe.types";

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

/** Pastes the copied keys onto owners, on the fields they have in common. */
export const pasteKeys = defineCommand({
  id: "keyframe.paste",
  label: "Paste keyframes",
  description: `Pastes what you copied (keyframe_copy) onto "ownerIds" (each ${OWNER_HELP}), one or more: the earliest copied key goes at "at" (a timeline time, microseconds; brought into the owner), the others keep their spacing on each owner's own time. Only fields the owner can key are pasted; a key on the same frame is replaced. Fails with keyframe.clipboard_empty, animation.owner_not_found, animation.invalid_value (a field that can't hold a copied value), or keyframe.no_target when none of them takes any key (keyframe_list_fields lists what each can), changing nothing. Returns { pasted }, the number of keys written.`,
  undoable: true,
  input: z.object({ at: time, ownerIds: z.array(ownerId).min(1) }),
  async run(ctx, input) {
    const copied = ctx.require(keyframeRef).clipboard.get(ctx.actor);
    if (!copied) {
      throw new CommandFailure("keyframe.clipboard_empty", "No keyframes have been copied.");
    }
    const state = ctx.require(projectRef).store.getState();
    const animation = ctx.require(animationRef);
    const edits: KeyEdit[] = [];
    let pasted = 0;
    for (const id of new Set(input.ownerIds)) {
      const owner = requireOwner(animation, state, id);
      const base = owner.toKeyTime(clampToOwner(owner, input.at));
      const edit: KeyEdit = { ownerId: id, tracks: {} };
      const paths = new Set(copied.keys.map((k) => k.path));
      for (const path of paths) {
        const field = animation.field(owner, path);
        if (!field) continue;
        const own = copied.keys.filter((k) => k.path === path);
        const added: Keyframe[] = own.map((k) => ({
          id: createId("key"),
          t: base + k.offset,
          value: checkKeyValue(field, k.value, { ownerId: id }),
          ...(k.ease && { ease: k.ease }),
          ...(k.smooth && { smooth: k.smooth }),
        }));
        const existing = trackAt(owner, path) ?? emptyTrack(field);
        const landings = added.map(({ t }) => ({ t, tolerance: toleranceAt(owner, t) }));
        const kept = existing.keys.filter(
          (k) => !landings.some(({ t, tolerance }) => Math.abs(t - k.t) <= tolerance),
        );
        const keys = [...kept, ...added].sort((a, b) => a.t - b.t);
        const copiedFrom = own.flatMap(({ value, next }, i) =>
          next === undefined ? [] : [{ id: added[i]!.id, from: value, to: next }],
        );
        edit.tracks[path] = reshape({ ...existing, keys }, [
          ...segmentsOf(existing),
          ...copiedFrom,
        ]);
        pasted += added.length;
      }
      if (Object.keys(edit.tracks).length > 0) edits.push(edit);
    }
    if (edits.length === 0) {
      throw new CommandFailure(
        "keyframe.no_target",
        "The copied keys don't fit there: none of the targets has a value they animate.",
      );
    }
    await animation.write(ctx, edits);
    return { pasted };
  },
});
