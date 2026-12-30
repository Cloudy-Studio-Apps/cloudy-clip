import { z } from "zod";
import { defineCommand } from "@/core";
import { invalidValue, reachAt } from "@/modules/animation";
import { mirrorEase, moveTrackKeys, reshape, segmentsOf, type KeyEase } from "@/modules/project";
import { OWNER_HELP, SMOOTH_HELP, keyRef } from "./keyframe.guards";
import { editSettled } from "./keyframe.write";

/** Stretches or flips keys around a time. */
export const scaleKeys = defineCommand({
  id: "keyframe.scale",
  label: "Stretch keyframes",
  description: `Scales the distance of keys, each { ownerId, path, keyId } (owner: ${OWNER_HELP}), from "pivot" (a timeline time, microseconds) by "factor" (not 0): 2 doubles the gaps, 0.5 halves them, -1 flips them around the pivot, reversing their curves; the way on from the last of them to the next key isn't flipped, so it keeps its curve while a key still follows. Times round to whole microseconds. A scaled key replaces a key you did not pick that it lands on, and scaled keys may end up outside their owner. ${SMOOTH_HELP} Fails with animation.owner_not_found, animation.key_not_found, or animation.invalid_value when keys would land on the same time, changing nothing. Returns { scaled }.`,
  undoable: true,
  input: z.object({
    keys: z.array(keyRef).min(1),
    pivot: z.number().int(),
    factor: z
      .number()
      .finite()
      .refine((n) => n !== 0, "factor can't be 0"),
  }),
  async run(ctx, { keys, pivot, factor }) {
    await editSettled(ctx, keys, ({ owner, path, track, picked }) => {
      const moves = new Map<string, number>();
      for (const { id, t } of picked) {
        const at = pivot + Math.round((owner.toTimeline(t) - pivot) * factor);
        moves.set(id, owner.toKeyTime(at));
      }
      if (new Set(moves.values()).size < moves.size) {
        throw invalidValue(path, "can't be scaled that far: keys would land on the same time", {
          ownerId: owner.id,
        });
      }
      const moved = moveTrackKeys(track, moves, (t) => reachAt(owner, t));
      if (factor > 0) return moved;
      const before = track.keys.filter((k) => moves.has(k.id));
      const order = moved.keys.filter((k) => moves.has(k.id));
      // Picked keys side by side in the track: their segments flip with them. Otherwise a
      // segment may reach a key that wasn't picked, so each key keeps its own ease, mirrored.
      // The segment on to a key that follows them wasn't flipped: it keeps its curve,
      // unless the flip took them past every other key.
      const at = before.map((k) => track.keys.indexOf(k));
      const together = at.every((n, i) => i === 0 || n === at[i - 1]! + 1);
      const next = together ? track.keys[at.at(-1)! + 1] : undefined;
      const follows = moved.keys.at(-1) !== order.at(-1);
      const onward = next && follows ? before.at(-1)!.ease : undefined;
      const eases = new Map<string, KeyEase | undefined>(
        order.map((k, i) => {
          if (!together) return [k.id, mirrorEase(k.ease)];
          const old = before[before.length - 2 - i];
          return [k.id, i === order.length - 1 ? onward : mirrorEase(old?.ease)];
        }),
      );
      const flippedKeys = moved.keys.map((k) => {
        if (!eases.has(k.id)) return k;
        const ease = eases.get(k.id);
        return {
          id: k.id,
          t: k.t,
          value: k.value,
          ...(ease && { ease }),
          ...(k.smooth && { smooth: k.smooth }),
        };
      });
      // An unpicked key may sit between two flipped ones now.
      const flipped = together ? segmentsOf({ ...track, keys: order }) : [];
      if (next) {
        flipped.push({ id: order.at(-1)!.id, from: before.at(-1)!.value, to: next.value });
      }
      return reshape({ ...moved, keys: flippedKeys }, flipped);
    });
    return { scaled: keys.length };
  },
});
