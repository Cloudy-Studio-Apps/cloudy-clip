import { z } from "zod";
import { defineCommand } from "@/core";
import {
  animationRef,
  checkKeyValue,
  invalidValue,
  keyAt,
  requireField,
  requireOwner,
  reachAt,
  trackAt,
} from "@/modules/animation";
import {
  inRange,
  moveTrackKeys,
  projectRef,
  withValues,
  withoutKeys,
  type KeyTrack,
  type KeyValue,
} from "@/modules/project";
import {
  OWNER_HELP,
  EASE_HELP,
  FIRST_EASE_HELP,
  LAST_EASE_HELP,
  SMOOTH_HELP,
  askedEase,
  keyRef,
  keyValue,
  ownerId,
  presetOrEase,
  time,
} from "./keyframe.guards";
import { editSettled, writeSettled } from "./keyframe.write";
import { withLastCurve } from "./logic/last";
import { movedTime } from "./logic/moves";
import { refId } from "./logic/picking";

/** Adds a key, or updates the one on that frame. */
export const setKey = defineCommand({
  id: "keyframe.set",
  label: "Set keyframe",
  description: `Adds a key to a field ("path") of an owner (${OWNER_HELP}) at a timeline time ("at", microseconds; brought into the owner's span), or updates the one on that frame. "value" is a number, a color like "#ff8800", a gradient { type, angle, stops } on a "paint" field, one of the field's values, true or false, or plain data (a list or an object), as the field's "blend" asks; without it a new key takes the value the field has there, and an updated one keeps its own. A field without keys becomes animated. "ease" is how the value moves to the next key: ${EASE_HELP}. Without it a new key takes its part of the curve it lands on, and an updated one keeps its own. A key added on a curve with handles, with neither value nor ease, is "smooth": moving it later turns the handles beside it, so set curves of your own after moving. ${SMOOTH_HELP} ${LAST_EASE_HELP} ${FIRST_EASE_HELP}: for an even move give the first key "linear". keyframe_list_fields lists the paths an owner can key, e.g. "transform.x", "sound.volumeDb", "sound.pan" or "speed.rate" on a clip. A path mask's shape, "masks.<maskId>.shape.points", takes the whole shape at once: every point of the mask by its id, each { x, y, inX, inY, outX, outY } (mask_list gives the ids and numbers); to move some points, mask_set_points is shorter. A track's or the master's volume line sits on the timeline from 0 with no end, stays when clips move, and adds to the fader (0 dB without keys). Keying "speed.rate" makes a speed ramp: the clip keeps its part of the file, so its length changes and what follows moves with the last Ripple choice. Fails with animation.owner_not_found, animation.not_keyable, animation.invalid_value or keyframe.unknown_curve (no preset has that id), changing nothing. Returns { key }, the key's id.`,
  undoable: true,
  input: z.object({
    ownerId,
    path: z.string(),
    at: time,
    value: keyValue.optional(),
    ease: presetOrEase.optional(),
  }),
  async run(ctx, input) {
    const state = ctx.require(projectRef).store.getState();
    const animation = ctx.require(animationRef);
    const owner = requireOwner(animation, state, input.ownerId);
    const field = requireField(animation, owner, input.path);
    const value =
      input.value === undefined
        ? undefined
        : checkKeyValue(field, input.value, { ownerId: owner.id });
    const ease = askedEase(input.ease);
    const { track, key } = keyAt(owner, field, input.at, value, ease);
    const old = trackAt(owner, input.path);
    // A curve given to the last key is its own.
    const next = old && ease && track.keys.at(-1) !== key ? withLastCurve(old, track) : track;
    // A new key is smooth only where it leaves the motion as it was.
    const ids = new Set([key.id]);
    await writeSettled(ctx, [{ ownerId: owner.id, tracks: { [input.path]: next } }], {
      ...(!old?.keys.some(({ id }) => id === key.id) && { named: ids }),
      ...(ease && { given: ids }),
    });
    return { key: key.id };
  },
});

/** Adds keys to several fields of one owner at once. */
export const setKeys = defineCommand({
  id: "keyframe.setMany",
  label: "Set keyframes",
  description: `Adds a key to each of an owner's fields (owner: ${OWNER_HELP}; "paths") at a timeline time ("at", microseconds; brought into the owner's span), each with the value the field has there; one already on that frame keeps its value. A key added on a curve with handles is "smooth", as with keyframe_set. ${SMOOTH_HELP} ${FIRST_EASE_HELP}: for an even move set those keys to "linear" with keyframe_set_ease. It is one step: if any path can't be keyed, nothing changes. Use it to key a row together, like "transform.x" and "transform.y". Fails with animation.owner_not_found or animation.not_keyable. Returns { keys }, the keys' ids by path.`,
  undoable: true,
  input: z.object({ ownerId, paths: z.array(z.string()).min(1), at: time }),
  async run(ctx, input) {
    const state = ctx.require(projectRef).store.getState();
    const animation = ctx.require(animationRef);
    const owner = requireOwner(animation, state, input.ownerId);
    const tracks: Record<string, KeyTrack> = {};
    const keys: Record<string, string> = {};
    for (const path of new Set(input.paths)) {
      const field = requireField(animation, owner, path);
      const made = keyAt(owner, field, input.at, undefined);
      tracks[path] = made.track;
      keys[path] = made.key.id;
    }
    await writeSettled(ctx, [{ ownerId: owner.id, tracks }], {
      named: new Set(Object.values(keys)),
    });
    return { keys };
  },
});

/** Removes keys. */
export const removeKeys = defineCommand({
  id: "keyframe.remove",
  label: "Remove keyframes",
  description: `Removes keys, each named by { ownerId, path, keyId } (owner: ${OWNER_HELP}). When a field's last key goes, its value stays as the field's static value (a volume line without keys is gone: the fader alone counts). ${SMOOTH_HELP} Fails with animation.owner_not_found or animation.key_not_found, changing nothing, if any key is gone. Returns { removed }.`,
  undoable: true,
  input: z.object({ keys: z.array(keyRef).min(1) }),
  async run(ctx, { keys }) {
    await editSettled(ctx, keys, ({ track, picked }) =>
      withoutKeys(track, new Set(picked.map(({ id }) => id))),
    );
    return { removed: keys.length };
  },
});

/** Moves keys in time, as one gesture. */
export const moveKeys = defineCommand({
  id: "keyframe.move",
  label: "Move keyframes",
  description: `Moves keys, each { ownerId, path, keyId } (owner: ${OWNER_HELP}) with an optional new "value", by "delta" microseconds of timeline time, all together. A key inside its owner stops at the edge (as keyframe_set does), so two keys pushed past it can end up on the same time; one already outside, as a trim leaves it, moves by "delta" as it is and may come in. A moved key replaces an unmoved one it lands on. ${SMOOTH_HELP} Fails with animation.owner_not_found, animation.key_not_found, animation.not_keyable (a value for a field that can't be keyed any more) or animation.invalid_value, changing nothing. Returns { moved }.`,
  undoable: true,
  input: z.object({
    keys: z.array(keyRef.extend({ value: keyValue.optional() })).min(1),
    delta: z.number().int(),
  }),
  async run(ctx, { keys, delta }) {
    const animation = ctx.require(animationRef);
    // By whole reference, since the halves of a split clip share key ids. The last one wins.
    const asked = new Map(keys.map((ref) => [refId(ref), ref]));
    await editSettled(ctx, keys, ({ owner, path, track, picked }) => {
      const moves = new Map<string, number>();
      const values = new Map<string, KeyValue>();
      for (const { id: keyId, t } of picked) {
        const place = { ownerId: owner.id, keyId };
        moves.set(keyId, movedTime(owner, t, delta));
        const value = asked.get(refId({ ...place, path }))?.value;
        if (value === undefined) continue;
        values.set(keyId, checkKeyValue(requireField(animation, owner, path), value, place));
      }
      return moveTrackKeys(track, moves, (t) => reachAt(owner, t), values);
    });
    return { moved: keys.length };
  },
});

/** Sets or offsets the values of keys. */
export const setKeyValues = defineCommand({
  id: "keyframe.setValues",
  label: "Change keyframe values",
  description: `Changes the values of keys, each { ownerId, path, keyId } (owner: ${OWNER_HELP}) with a new "value" (what keyframe_set takes) or an "offset" added to a number (numbers only; the result is brought into the field's range, by whole turns where it goes round, like a rotation, else stopping at its limit). ${SMOOTH_HELP} Fails with animation.owner_not_found, animation.key_not_found, animation.not_keyable (a field that can't be keyed any more) or animation.invalid_value, changing nothing. Returns { changed }.`,
  undoable: true,
  input: z.object({
    keys: z
      .array(keyRef.extend({ value: keyValue.optional(), offset: z.number().finite().optional() }))
      .min(1),
  }),
  async run(ctx, { keys }) {
    const animation = ctx.require(animationRef);
    const asked = new Map(keys.map((ref) => [refId(ref), ref]));
    await editSettled(ctx, keys, ({ owner, path, track, picked }) => {
      const values = new Map<string, KeyValue>();
      for (const key of picked) {
        const place = { ownerId: owner.id, keyId: key.id };
        const { value, offset } = asked.get(refId({ ...place, path }))!;
        if (value === undefined && offset === undefined) {
          throw invalidValue(path, "needs a value or an offset", place);
        }
        let next =
          value === undefined
            ? key.value
            : checkKeyValue(requireField(animation, owner, path), value, place);
        if (offset !== undefined) {
          if (typeof next !== "number") {
            throw invalidValue(path, "can't take an offset, which is for numbers only", place);
          }
          next = inRange(track, next + offset);
        }
        values.set(key.id, next);
      }
      return withValues(track, values);
    });
    return { changed: keys.length };
  },
});
