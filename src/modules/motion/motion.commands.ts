import { z } from "zod";
import { clamp, deepEqual, defineCommand } from "@/core";
import { animationRef, requireOwner, type KeyEdit } from "@/modules/animation";
import { askedEase, EASE_HELP, presetOrEase } from "@/modules/keyframe";
import {
  projectConfig,
  projectRef,
  type ClipId,
  type ClipMotion,
  type MotionPart,
} from "@/modules/project";
import { inOrder, ORDERS } from "./logic/order";
import { clearing, keysIn, stretchOf } from "./logic/overlap";
import { longestDelay } from "./logic/sides";
import { motionConfig } from "./motion.config";
import { requireClips, requirePart } from "./motion.guards";
import { motionRef } from "./motion.ref";
import type { StaggerOrder } from "./motion.types";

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
  ease: presetOrEase.optional().describe("In and Out: its curve"),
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
      "In and Out: mixed into the preset at the far end: fade, size (a factor), turn (degrees)",
    ),
  blur: z.number().min(0).max(1).nullable().optional().describe("In and Out: blur at the far end"),
  origin: z
    .strictObject({ x: fromCenter, y: fromCenter })
    .nullable()
    .optional()
    .describe(
      "In and Out: the point that stays in place, as shares of the picture from its center",
    ),
  rest: wait.nullable().optional().describe("Loop: stillness between turns, microseconds"),
  times: length.nullable().optional().describe("Loop: how many turns; null is always"),
  keys: z.enum(["keep", "replace"]).default("keep"),
});

/** Gives clips an In, an Out or a Loop, changes the one they have, or removes it. */
export const setMotion = defineCommand({
  id: "motion.set",
  label: "Animate clip",
  description: `Makes picture clips enter ("in"), leave ("out") or keep moving ("loop"), in one step. With "preset" the part starts over with that preset's defaults and only keeps its delay; null removes it. Without "preset" what you give changes the part that is there and the rest stays (clips without it are left out); null takes an add, blur, origin, rest or times away. "ease" is ${EASE_HELP}, but not a "value" curve. In and Out that don't fit in the clip shrink in proportion, and on an edge with a transition that plays, the transition plays instead. The movement adds up with the clip's keyframes: both play. "keys" says what happens to keys on position, scale, stretch, rotation and opacity in the stretch the part plays in (its delay included; a loop: the whole clip): "keep" (the default) leaves them, "replace" deletes them, the value outside the stretch staying as it was, but not on a field whose keys repeat past the stretch or whose Bounce, Elastic, Spring or Steps curve crosses its edge: that one keeps its keys. Fails with motion.clip_not_found, motion.unsupported, motion.unknown_preset, motion.wrong_part (the preset or a value isn't for that part), motion.no_part (no preset given and no clip has the part), motion.invalid_options or keyframe.unknown_curve, changing nothing. Returns { clips, overlaps }: the ids of the clips it was applied to, and by clip id the fields that had keys in the stretch, kept or not.`,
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
    const edits: KeyEdit[] = [];
    for (const clip of clips) {
      const motion = api.changed(state, clip, asked);
      if (!deepEqual(clip.motion, motion)) next.set(clip.id, motion);
      if (!motion?.[part]) continue;
      const owner = requireOwner(animation, state, clip.id);
      const stretch = stretchOf(owner, { ...clip, motion }, part);
      const paths = keysIn(owner, stretch);
      if (paths.length === 0) continue;
      overlaps[clip.id] = paths;
      if (keys === "replace") edits.push(clearing(owner, paths, stretch, part));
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
    return { clips: clips.map(({ id }) => id), overlaps };
  },
});

/** Starts a part of several clips one after another. */
export const staggerMotion = defineCommand({
  id: "motion.stagger",
  label: "Animate one after another",
  description:
    'Makes a part ("in", "out" or "loop") of several clips play one after another, in one step: each clip\'s delay becomes "gap" (microseconds) times its place in the "order": "forward" (by when the clips start, those that start together from the top track down), "backward", "middle" (from the middle out, two middle ones together) or "random" (always the same for the same clips). An Out\'s delay counts back from the clip\'s end. A gap of 0 puts them all together. A delay is held to what fits in its clip. Clips without the part are left out. Fails with motion.clip_not_found, motion.unsupported and motion.no_part (none has it), changing nothing. Returns { clips: [{ id, delay }] } in the order they start.',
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
    const delays = clips.map((clip, i) => ({
      id: clip.id,
      delay: clamp(gap * places[i]!, 0, longestDelay(clip, part)),
    }));
    ctx.mutate(store, (draft) => {
      for (const { id, delay } of delays) draft.clips[id]!.motion![part]!.delay = delay;
    });
    return { clips: delays };
  },
});

/** Every command the motion module registers. */
export const motionCommands = [setMotion, staggerMotion];
