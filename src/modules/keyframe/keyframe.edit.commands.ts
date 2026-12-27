import { z } from "zod";
import { defineCommand } from "@/core";
import {
  animationRef,
  checkKeyValue,
  clampToOwner,
  invalidValue,
  keyAt,
  requireField,
  requireKey,
  requireOwner,
  type KeyEdit,
} from "@/modules/animation";
import {
  keyEase,
  keyTolerance,
  moveTrackKeys,
  projectRef,
  withValues,
  withoutKeys,
  type KeyTrack,
  type KeyValue,
} from "@/modules/project";
import { grouped, keyRef, keyValue, time } from "./keyframe.guards";

/** Adds a key, or updates the one on that frame. */
export const setKey = defineCommand({
  id: "keyframe.set",
  label: "Set keyframe",
  description:
    'Adds a key to a clip\'s field at a timeline time ("at", microseconds; brought into the clip), or updates the one on that frame. "value" defaults to the value the field has there. A field without keys becomes animated. "ease" is how the value moves to the next key: {kind:"linear"}, {kind:"hold"}, {kind:"bezier",x1,y1,x2,y2} (x from 0 to 1) or {kind:"named",name:"bounce"|"elastic"}. keyframe_list_fields lists the paths a clip can key, e.g. "transform.x", "sound.volumeDb", "sound.pan" or "speed.rate". Keying "speed.rate" makes a speed ramp: the clip keeps its part of the file, so its length changes and what follows moves with the last Ripple choice. Returns { key }, the key\'s id.',
  undoable: true,
  input: z.object({
    clipId: z.string(),
    path: z.string(),
    at: time,
    value: keyValue.optional(),
    ease: keyEase.optional(),
  }),
  async run(ctx, input) {
    const state = ctx.require(projectRef).store.getState();
    const animation = ctx.require(animationRef);
    const owner = requireOwner(animation, state, input.clipId);
    const field = requireField(animation, owner, input.path);
    const value =
      input.value === undefined
        ? owner.read(field, clampToOwner(owner, input.at))
        : checkKeyValue(field, input.value, { ownerId: owner.id });
    const { track, key } = keyAt(owner, field, input.at, value, input.ease);
    await animation.write(ctx, [{ ownerId: owner.id, tracks: { [input.path]: track } }]);
    return { key: key.id };
  },
});

/** Adds keys to several fields of one clip at once. */
export const setKeys = defineCommand({
  id: "keyframe.setMany",
  label: "Set keyframes",
  description:
    'Adds a key to each of a clip\'s fields at a timeline time ("at", microseconds; brought into the clip), or updates the one on that frame, each with the value the field has there. It is one step: if any path can\'t be keyed, nothing changes. Use it to key a row together, like "transform.x" and "transform.y". Returns { keys }, the keys\' ids by path.',
  undoable: true,
  input: z.object({ clipId: z.string(), paths: z.array(z.string()).min(1), at: time }),
  async run(ctx, input) {
    const state = ctx.require(projectRef).store.getState();
    const animation = ctx.require(animationRef);
    const owner = requireOwner(animation, state, input.clipId);
    const at = clampToOwner(owner, input.at);
    const tracks: Record<string, KeyTrack> = {};
    const keys: Record<string, string> = {};
    for (const path of new Set(input.paths)) {
      const field = requireField(animation, owner, path);
      const made = keyAt(owner, field, at, owner.read(field, at));
      tracks[path] = made.track;
      keys[path] = made.key.id;
    }
    await animation.write(ctx, [{ ownerId: owner.id, tracks }]);
    return { keys };
  },
});

/** Removes keys. */
export const removeKeys = defineCommand({
  id: "keyframe.remove",
  label: "Remove keyframes",
  description:
    "Removes keys, each named by { clipId, path, keyId }. When a field's last key goes, its value stays as the field's static value. Fails with animation.owner_not_found or animation.key_not_found, changing nothing, if any key is gone. Returns { removed }.",
  undoable: true,
  input: z.object({ keys: z.array(keyRef).min(1) }),
  async run(ctx, input) {
    const state = ctx.require(projectRef).store.getState();
    const animation = ctx.require(animationRef);
    const edits: KeyEdit[] = [];
    for (const [ownerId, paths] of grouped(input.keys)) {
      const owner = requireOwner(animation, state, ownerId);
      const edit: KeyEdit = { ownerId, tracks: {}, statics: {} };
      for (const [path, refs] of paths) {
        const { track } = requireKey(owner, refs[0]!);
        for (const ref of refs) requireKey(owner, ref);
        const left = withoutKeys(track, new Set(refs.map((r) => r.keyId)));
        edit.tracks[path] = left;
        if (!left) edit.statics![path] = track.keys[track.keys.length - 1]!.value;
      }
      edits.push(edit);
    }
    await animation.write(ctx, edits);
    return { removed: input.keys.length };
  },
});

/** Moves keys in time, as one gesture. */
export const moveKeys = defineCommand({
  id: "keyframe.move",
  label: "Move keyframes",
  description:
    'Moves keys by "delta" microseconds of timeline time, all together, each with an optional new "value". A key moved past the edge of the clip stops at the edge (brought into the clip, as keyframe_set does). A moved key replaces an unmoved one it lands on. Fails with animation.owner_not_found, animation.key_not_found or animation.invalid_value, changing nothing. Returns { moved }.',
  undoable: true,
  input: z.object({
    keys: z.array(keyRef.extend({ value: keyValue.optional() })).min(1),
    delta: z.number().int(),
  }),
  async run(ctx, input) {
    const state = ctx.require(projectRef).store.getState();
    const animation = ctx.require(animationRef);
    const edits: KeyEdit[] = [];
    for (const [ownerId, paths] of grouped(input.keys)) {
      const owner = requireOwner(animation, state, ownerId);
      const edit: KeyEdit = { ownerId, tracks: {} };
      for (const [path, refs] of paths) {
        const { track } = requireKey(owner, refs[0]!);
        const moves = new Map<string, number>();
        const values = new Map<string, KeyValue>();
        for (const ref of refs) {
          const { key } = requireKey(owner, ref);
          const to = clampToOwner(owner, owner.toTimeline(key.t) + input.delta);
          moves.set(key.id, owner.toKeyTime(to));
          if (ref.value !== undefined) {
            const field = requireField(animation, owner, path);
            values.set(key.id, checkKeyValue(field, ref.value, { ownerId, keyId: key.id }));
          }
        }
        edit.tracks[path] = moveTrackKeys(track, moves, keyTolerance(owner.frame), values);
      }
      edits.push(edit);
    }
    await animation.write(ctx, edits);
    return { moved: input.keys.length };
  },
});

/** Sets or offsets the values of keys. */
export const setKeyValues = defineCommand({
  id: "keyframe.setValues",
  label: "Change keyframe values",
  description:
    'Changes the values of keys, each { clipId, path, keyId } with a new "value" or an "offset" added to a number (the result stays within the field\'s range). Fails with animation.owner_not_found, animation.key_not_found or animation.invalid_value, changing nothing. Returns { changed }.',
  undoable: true,
  input: z.object({
    keys: z
      .array(keyRef.extend({ value: keyValue.optional(), offset: z.number().finite().optional() }))
      .min(1),
  }),
  async run(ctx, input) {
    const state = ctx.require(projectRef).store.getState();
    const animation = ctx.require(animationRef);
    const edits: KeyEdit[] = [];
    for (const [ownerId, paths] of grouped(input.keys)) {
      const owner = requireOwner(animation, state, ownerId);
      const edit: KeyEdit = { ownerId, tracks: {} };
      for (const [path, refs] of paths) {
        const { track } = requireKey(owner, refs[0]!);
        const values = new Map<string, KeyValue>();
        for (const ref of refs) {
          const { key } = requireKey(owner, ref);
          const place = { ownerId, keyId: key.id };
          if (ref.value === undefined && ref.offset === undefined) {
            throw invalidValue(path, "needs a value or an offset", place);
          }
          let next: KeyValue =
            ref.value === undefined
              ? key.value
              : checkKeyValue(requireField(animation, owner, path), ref.value, place);
          if (ref.offset !== undefined) {
            if (typeof next !== "number") throw invalidValue(path, "can't take an offset", place);
            next = Math.min(
              track.max ?? Infinity,
              Math.max(track.min ?? -Infinity, next + ref.offset),
            );
          }
          values.set(key.id, next);
        }
        edit.tracks[path] = withValues(track, values);
      }
      edits.push(edit);
    }
    await animation.write(ctx, edits);
    return { changed: input.keys.length };
  },
});
