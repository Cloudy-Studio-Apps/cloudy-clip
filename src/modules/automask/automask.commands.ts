import { z } from "zod";
import { CommandFailure, createId, defineCommand } from "@/core";
import {
  AUTO_REFINE_DEFAULTS,
  MARKER_COLORS,
  projectRef,
  sourceSpan,
  type AutoPrompt,
  type ClipMask,
} from "@/modules/project";
import { requireAuto, requireTarget } from "./automask.guards";
import { buildPrompt, frameAt } from "./automask.prompt";
import { automaskRef } from "./automask.ref";
import { autoBox, autoPoint, autoQuality, autoRefine, micros } from "./automask.schema";
import { snapWithin } from "./logic/frames";

const SPACE =
  "Clicks and boxes are in output px from the frame's top-left; they are mapped through the clip's picture at \"at\" (a timeline time) to 0..1 of the file's picture. A clip with turn, tilt or depth counts as flat there: give the points as if those three were 0, which is how automask_look shows it.";
const FAILS =
  "automask.clip_not_found, automask.not_found, automask.not_media (sound, a clip with no file, an animated image), automask.off_picture and automask.invalid";

/** Adds an auto mask: a click (or box) on one frame of a video or still clip. */
export const addAutoMask = defineCommand({
  id: "automask.add",
  label: "Add auto mask",
  description: `Adds an auto mask to a video or still clip, from "points" ({ x, y, include }: include true marks the object, false what to leave out) and/or a "box" at timeline time "at". ${SPACE} "name" defaults to "Auto N"; "quality" (faster or better) defaults to the user's setting. The mask has no range until automask_track. Fails with ${FAILS}. Returns { maskId }.`,
  undoable: true,
  input: z.object({
    clipId: z.string(),
    at: micros,
    points: z.array(autoPoint),
    box: autoBox.optional(),
    name: z.string().trim().min(1).optional(),
    quality: autoQuality.optional(),
  }),
  run(ctx, { clipId, at, points, box, name, quality }) {
    const { store } = ctx.require(projectRef);
    const state = store.getState();
    const target = requireTarget(ctx, state, clipId);
    const prompt = buildPrompt(state, target, at, points, box);
    if (!prompt) throw new CommandFailure("automask.invalid", "Give a click or a box.");
    const { clip } = target;
    const taken = new Set(Object.values(clip.masks ?? {}).map((m) => m.name));
    let n = 1;
    while (taken.has(`Auto ${n}`)) n++;
    const mask: ClipMask = {
      id: createId("mask"),
      name: name ?? `Auto ${n}`,
      color: MARKER_COLORS[Object.keys(clip.masks ?? {}).length % MARKER_COLORS.length]!,
      mode: "add",
      opacity: 1,
      feather: 0,
      expansion: 0,
      x: 0,
      y: 0,
      rotation: 0,
      shape: {
        kind: "auto",
        prompts: [prompt],
        range: null,
        quality: quality ?? ctx.require(automaskRef).settings.getState().defaultQuality,
        refine: { ...AUTO_REFINE_DEFAULTS },
      },
    };
    ctx.mutate(store, (draft) => {
      const target = draft.clips[clipId]!;
      (target.masks ??= {})[mask.id] = mask;
      (target.maskOrder ??= []).push(mask.id);
    });
    return { maskId: mask.id };
  },
});

/** Replaces, inserts or removes the clicks of one frame of an auto mask. */
export const setAutoPrompt = defineCommand({
  id: "automask.setPrompt",
  label: "Set auto mask clicks",
  description: `Sets the clicks and box of the frame at timeline time "at" (snapped to the file's frames): replaces that frame's, or adds a frame in order; no points and no box removes that frame. The last frame can't be removed. Instead of "points"/"box" you can give "add": { point?: { x, y, include }, box? } in output px, which is added to the frame's stored clicks (the stored ones are kept exactly; a new box replaces the frame's box). Only the stretches next to that frame track again. ${SPACE} Fails with ${FAILS}, and automask.last_prompt.`,
  undoable: true,
  input: z.object({
    clipId: z.string(),
    maskId: z.string(),
    at: micros,
    points: z.array(autoPoint).default([]),
    box: autoBox.optional(),
    add: z.object({ point: autoPoint.optional(), box: autoBox.optional() }).optional(),
  }),
  run(ctx, { clipId, maskId, at, points, box, add }) {
    const { store } = ctx.require(projectRef);
    const state = store.getState();
    const target = requireTarget(ctx, state, clipId);
    const { shape } = requireAuto(target.clip, maskId);
    const frame = frameAt(target, at);
    let prompt: AutoPrompt | null;
    if (add) {
      const news = buildPrompt(state, target, at, add.point ? [add.point] : [], add.box);
      if (!news) throw new CommandFailure("automask.invalid", "Give a click or a box to add.");
      const stored = shape.prompts.find((p) => p.at === frame);
      const merged: AutoPrompt = {
        at: frame,
        points: [...(stored?.points ?? []), ...news.points],
      };
      const newBox = news.box ?? stored?.box;
      if (newBox) merged.box = newBox;
      prompt = merged;
    } else {
      prompt = buildPrompt(state, target, at, points, box);
    }
    const prompts: AutoPrompt[] = shape.prompts.filter((p) => p.at !== frame);
    if (prompt) {
      prompts.push(prompt);
      prompts.sort((a, b) => a.at - b.at);
    } else if (prompts.length === shape.prompts.length) {
      throw new CommandFailure("automask.invalid", "There are no clicks on this frame.");
    } else if (prompts.length === 0) {
      throw new CommandFailure("automask.last_prompt", "An auto mask needs at least one frame.");
    }
    ctx.mutate(store, (draft) => {
      const mask = draft.clips[clipId]!.masks![maskId]!;
      if (mask.shape.kind === "auto") mask.shape.prompts = prompts;
    });
    return {};
  },
});

/** Changes an auto mask's quality and refine values. */
export const setAutoOptions = defineCommand({
  id: "automask.setOptions",
  label: "Auto mask options",
  description: `Sets an auto mask's "quality" (faster or better; tracks again) and any of "refine" consistency, cleanup and edge (each a whole number 0 to 100; only remakes the matte). Fails with automask.clip_not_found, automask.not_found and automask.invalid.`,
  undoable: true,
  input: z.object({
    clipId: z.string(),
    maskId: z.string(),
    quality: autoQuality.optional(),
    refine: autoRefine.partial().optional(),
  }),
  run(ctx, { clipId, maskId, quality, refine }) {
    const { store } = ctx.require(projectRef);
    const state = store.getState();
    const clip = Object.hasOwn(state.clips, clipId) ? state.clips[clipId] : undefined;
    if (!clip) throw new CommandFailure("automask.clip_not_found", `No clip "${clipId}".`);
    requireAuto(clip, maskId);
    for (const [key, value] of Object.entries(refine ?? {})) {
      if (value < 0 || value > 100) {
        throw new CommandFailure("automask.invalid", `${key} must be between 0 and 100.`);
      }
    }
    ctx.mutate(store, (draft) => {
      const shape = draft.clips[clipId]!.masks![maskId]!.shape;
      if (shape.kind !== "auto") return;
      if (quality) shape.quality = quality;
      for (const [key, value] of Object.entries(refine ?? {})) {
        if (value !== undefined) shape.refine[key as keyof typeof shape.refine] = value;
      }
    });
    return {};
  },
});

/** Sets the span of the file an auto mask is tracked over; it only grows. */
export const trackAutoMask = defineCommand({
  id: "automask.track",
  label: "Track auto mask",
  description: `Sets the range an auto mask is tracked over, in the file's time (microseconds): "from" and/or "to"; with neither, the whole part of the file the clip plays. The range only grows: the side not named keeps the earlier range (the span of the clicked frames on a first track). It is cut to the part of the file the clip plays and snapped to frames. Returns at once; the work runs in the background (see automask_status). Fails with automask.clip_not_found, automask.not_found, automask.not_media, automask.not_still (a still has nothing to track) and automask.invalid (also when no click lies inside the range).`,
  undoable: true,
  input: z.object({
    clipId: z.string(),
    maskId: z.string(),
    from: micros.optional(),
    to: micros.optional(),
  }),
  run(ctx, { clipId, maskId, from, to }) {
    const { store } = ctx.require(projectRef);
    const target = requireTarget(ctx, store.getState(), clipId);
    if (target.still) {
      throw new CommandFailure("automask.not_still", "A still image has nothing to track.");
    }
    const { clip, picture } = target;
    const { shape } = requireAuto(clip, maskId);
    const lo = clip.sourceIn;
    const hi = Math.min(lo + sourceSpan(clip), picture.duration);
    const fit = (t: number) => snapWithin(t, picture.fps, lo, hi);
    const first = shape.prompts[0]!.at;
    const last = shape.prompts[shape.prompts.length - 1]!.at;
    const before = shape.range ?? { from: first, to: last };
    const whole = from === undefined && to === undefined;
    const next = {
      from: fit(Math.min(before.from, whole ? lo : (from ?? before.from))),
      to: fit(Math.max(before.to, whole ? hi : (to ?? before.to))),
    };
    if (next.to <= next.from) {
      throw new CommandFailure("automask.invalid", "The range has nothing to track.");
    }
    // A segment needs a clicked end; a trimmed head can leave every click outside.
    if (!shape.prompts.some((p) => p.at >= next.from && p.at <= next.to)) {
      throw new CommandFailure("automask.invalid", "Click the object inside the clip first.");
    }
    ctx.mutate(store, (draft) => {
      const mask = draft.clips[clipId]!.masks![maskId]!;
      if (mask.shape.kind === "auto") mask.shape.range = next;
    });
    return { range: next };
  },
});

/** Stops an auto mask's tracking and matte making; the range stays and what finished is kept. */
export const cancelAutoMask = defineCommand({
  id: "automask.cancel",
  label: "Cancel auto mask",
  description:
    "Stops the work on an auto mask (its tracking, then its matte): the range stays, finished stretches are kept, and nothing starts again for it until its clicks, range or options change. Not undoable. Returns { cancelled }: how many jobs were stopped (0 when none ran or waited).",
  undoable: false,
  input: z.object({ clipId: z.string(), maskId: z.string() }),
  run(ctx, { clipId, maskId }) {
    return { cancelled: ctx.require(automaskRef).jobs.cancel(clipId, maskId) };
  },
});
