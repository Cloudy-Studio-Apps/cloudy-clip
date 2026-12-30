import { z } from "zod";
import { clamp, deepEqual, defineCommand } from "@/core";
import { animationRef, requireOwner, type KeyEdit } from "@/modules/animation";
import { askedEase, presetOrEase } from "@/modules/keyframe";
import {
  formatOf,
  frameDuration,
  isJoined,
  projectConfig,
  projectRef,
  type ClipId,
  type ClipMotion,
  type MotionPart,
} from "@/modules/project";
import { inOrder, ORDERS } from "./logic/order";
import { clearing, keysIn, stretchOf } from "./logic/overlap";
import { longestDelay, withPart } from "./logic/sides";
import { motionConfig } from "./motion.config";
import { requireClips, requirePart } from "./motion.guards";
import { motionRef } from "./motion.ref";
import type { KeptReason, StaggerOrder } from "./motion.types";

const { size, turn } = motionConfig.add;
const { reach } = projectConfig.motion;

const clipIds = z.array(z.string()).min(1);
/** Which part of a clip's motion, as the commands and tools name it. */
export const motionPart = z.enum(["in", "out", "loop"] satisfies MotionPart[]);
const wait = z.number().int().min(0);
const length = z.number().int().positive();
const fromCenter = z.number().min(-reach).max(reach);

const setInput = z.object({
  clipIds,
  part: motionPart,
  preset: z
    .string()
    .nullable()
    .optional()
    .describe("Preset id (see motion_list_presets); null removes the part"),
  duration: length
    .optional()
    .describe("In and Out: how long it takes. Loop: one turn. Microseconds"),
  delay: wait
    .optional()
    .describe(
      "In: the wait before it starts. Out: how long before the clip's end it is over. Loop: the wait before its turns. Microseconds",
    ),
  ease: presetOrEase
    .optional()
    .describe(
      'In and Out: its curve, as keyframe_set_ease takes it (an id from keyframe_list_eases, or a curve), but not a "value" one',
    ),
  options: z.record(z.string(), z.unknown()).optional().describe("Some of the preset's options"),
  add: z
    .strictObject({
      fade: z.literal(true).nullable().optional(),
      size: z.number().min(size.min).max(size.max).nullable().optional(),
      turn: z.number().min(turn.min).max(turn.max).nullable().optional(),
    })
    .nullable()
    .optional()
    .describe(
      "In and Out: mixed into the preset at the far end: fade, size (a factor), turn (degrees); null takes one, or all, away",
    ),
  blur: z
    .number()
    .min(0)
    .max(1)
    .nullable()
    .optional()
    .describe("In and Out: blur at the far end; null is none"),
  origin: z
    .strictObject({ x: fromCenter, y: fromCenter })
    .nullable()
    .optional()
    .describe(
      "In and Out: the point that stays in place, as shares of the picture from its center; null is the clip's own pivot",
    ),
  rest: wait
    .nullable()
    .optional()
    .describe("Loop: stillness between turns, microseconds; null is none"),
  times: length.nullable().optional().describe("Loop: how many turns; null is always"),
  keys: z.enum(["keep", "replace"]).default("keep"),
});

/** Gives clips an In, an Out or a Loop, changes the one they have, or removes it. */
export const setMotion = defineCommand({
  id: "motion.set",
  label: "Animate clip",
  description:
    'Makes picture clips enter ("in"), leave ("out") or keep moving ("loop"), in one step. "preset" starts the part over with that preset\'s defaults, keeping only its delay; null removes it. Without "preset", what you give changes the part that is there, the rest stays, and clips without the part are left out. In and Out too long for the clip shrink in proportion; where a transition plays, it plays instead of them. On a piece of a split In or Out, a new preset, duration or delay makes the part whole again. The movement adds up with the clip\'s keyframes. "keys" is about those on position, scale, stretch, rotation and opacity while the part plays (its delay included; a loop: the whole clip): "keep" (the default), or "replace", which deletes them and leaves the values at any other time as they were. Fails with motion.clip_not_found, motion.unsupported, motion.unknown_preset, motion.wrong_part (the preset or a value isn\'t for that part), motion.no_part (no preset given and no clip has the part), motion.invalid_options or keyframe.unknown_curve, changing nothing. Returns { clips, overlaps, kept }: the ids of the clips that changed; by clip id, the fields that had keys while the part plays; and by clip id, the fields whose keys "replace" had to leave, each with why: "repeats" (they repeat at other times too) or "curve" (a Bounce, Elastic, Spring or Steps curve goes on past that time).',
  undoable: true,
  input: setInput,
  async run(ctx, { clipIds: ids, keys, ease, ...change }) {
    const { store } = ctx.require(projectRef);
    const api = ctx.require(motionRef);
    const animation = ctx.require(animationRef);
    const state = store.getState();
    const asked = { ...change, ease: askedEase(ctx, ease) };
    const { part } = change;
    const picked = requireClips(api, state, ids);
    const clips = change.preset === undefined ? requirePart(picked, part) : picked;

    const next = new Map<ClipId, ClipMotion | undefined>();
    const overlaps: Record<ClipId, string[]> = {};
    const kept: Record<ClipId, Record<string, KeptReason>> = {};
    const edits: KeyEdit[] = [];
    for (const clip of clips) {
      const motion = api.changed(state, clip, asked);
      if (!deepEqual(clip.motion, motion)) next.set(clip.id, motion);
      if (!motion?.[part] || (part !== "loop" && isJoined(state, clip, part))) continue;
      const owner = requireOwner(animation, state, clip.id);
      const stretch = stretchOf(owner, { ...clip, motion }, part);
      const paths = keysIn(owner, stretch);
      if (paths.length === 0) continue;
      overlaps[clip.id] = paths;
      if (keys === "keep") continue;
      const cleared = clearing(owner, paths, stretch, part);
      if (Object.keys(cleared.edit.tracks).length > 0) edits.push(cleared.edit);
      if (Object.keys(cleared.kept).length > 0) kept[clip.id] = cleared.kept;
    }
    // Stored as cut: settling would turn handles outside the stretch.
    await animation.write(ctx, edits, false);
    if (next.size > 0) {
      ctx.mutate(store, (draft) => {
        for (const [id, motion] of next) {
          if (motion) draft.clips[id]!.motion = motion;
          else delete draft.clips[id]!.motion;
        }
      });
    }
    const changed = new Set([...next.keys(), ...edits.map(({ ownerId }) => ownerId)]);
    return { clips: [...changed], overlaps, kept };
  },
});

/** Starts a part of several clips one after another. */
export const staggerMotion = defineCommand({
  id: "motion.stagger",
  label: "Animate one after another",
  description:
    'Makes a part ("in", "out" or "loop") of several clips play one after another, in one step: each clip\'s delay becomes "gap" (microseconds) times its place in the "order": "forward" (by when the clips start, those that start together from the top track down), "backward", "middle" (from the middle out, two middle ones together) or "random" (always the same for the same clips). An Out\'s delay counts back from the clip\'s end. A gap of 0 puts them all together. A delay is held to what fits in its clip (a loop still starts before the clip ends), and a piece of a split In or Out is whole again. Clips without the part are left out. Fails with motion.clip_not_found, motion.unsupported and motion.no_part (none has it), changing nothing. Returns { clips: [{ id, delay }] } in the order they start.',
  undoable: true,
  input: z.object({
    clipIds,
    part: motionPart,
    gap: wait.describe("Microseconds between one and the next"),
    order: z.enum(Object.keys(ORDERS) as [StaggerOrder, ...StaggerOrder[]]).default("forward"),
  }),
  run(ctx, { clipIds: ids, part, gap, order }) {
    const { store } = ctx.require(projectRef);
    const state = store.getState();
    const picked = requireClips(ctx.require(motionRef), state, ids);
    const clips = inOrder(state, requirePart(picked, part));
    const places = ORDERS[order](clips);
    const next = clips.map((clip, i) => {
      const block = clip.motion![part]!;
      // Whole first: what fits is measured without what a split cut off on its side.
      const whole = { duration: clip.duration, motion: withPart(clip, part, block) };
      const longest = longestDelay(whole, part, frameDuration(formatOf(state, clip)));
      const delay = clamp(gap * places[i]!, 0, longest);
      return { clip, motion: withPart(clip, part, { ...block, delay })! };
    });
    ctx.mutate(store, (draft) => {
      for (const { clip, motion } of next) {
        if (!deepEqual(clip.motion, motion)) draft.clips[clip.id]!.motion = motion;
      }
    });
    return { clips: next.map(({ clip, motion }) => ({ id: clip.id, delay: motion[part]!.delay })) };
  },
});

/** Every command the motion module registers. */
export const motionCommands = [setMotion, staggerMotion];
