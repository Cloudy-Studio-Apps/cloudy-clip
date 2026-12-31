import { z } from "zod";
import { createId, deepEqual, defineCommand, microsToSeconds, type CommandContext } from "@/core";
import { askedEase, presetOrEase } from "@/modules/keyframe";
import { projectRef, type Clip, type ClipId } from "@/modules/project";
import { textConfig, textOrder, textUnit, textWhen, type TextAnimation } from "@/modules/text";
import { animationsOf, changedAnimations } from "./kinetic.change";
import { kineticConfig } from "./kinetic.config";
import { notFound, requireClips } from "./kinetic.guards";
import { kineticRef } from "./kinetic.ref";

const { most, ranges } = textConfig.animations;
const { overlap } = ranges;
const { length: newLength } = kineticConfig;

const clipIds = z.array(z.string()).min(1);
const wait = z.number().int().min(0);
const length = z.number().int().positive();

const values = {
  by: textUnit
    .optional()
    .describe('What moves as one piece: "letter", "word", "line" or "all" (the whole text)'),
  order: textOrder.optional().describe("Which piece goes first"),
  overlap: z
    .number()
    .min(overlap.min)
    .max(overlap.max)
    .optional()
    .describe(
      `How much the pieces play at once: ${overlap.min} one at a time, ${overlap.max} all together`,
    ),
  duration: length
    .nullable()
    .optional()
    .describe(
      "Start and End: how long the whole animation takes, all pieces together. Loop: one turn. Microseconds; null is the preset's own",
    ),
  delay: wait
    .optional()
    .describe(
      "Start: the wait before it. End: how long before the clip's end it is over. Loop: how late its turns run. Microseconds",
    ),
  ease: presetOrEase
    .nullable()
    .optional()
    .describe(
      'Start and End: the curve of each piece, as keyframe_set_ease takes it (an id from keyframe_list_eases, or a curve), but not a "value" one; null is the preset\'s own',
    ),
};

/** The curve asked for, an id read as its curve; null and undefined pass through. */
const easeAsked = (ctx: CommandContext, ease: Parameters<typeof askedEase>[1] | null) =>
  ease === null ? null : askedEase(ctx, ease);

/** Stores the lists that differ, in one step, and returns the clips that changed. */
function write(
  ctx: CommandContext,
  lists: readonly (readonly [Clip, readonly TextAnimation[]])[],
): ClipId[] {
  const next = lists.filter(([clip, list]) => !deepEqual(animationsOf(clip), list));
  if (next.length > 0) {
    ctx.mutate(ctx.require(projectRef).store, (draft) => {
      for (const [clip, list] of next) {
        const { props } = draft.clips[clip.id]!;
        if (list.length > 0) props.animations = [...list];
        else delete props.animations;
      }
    });
  }
  return next.map(([clip]) => clip.id);
}

function picked(ctx: CommandContext, ids: readonly ClipId[]) {
  const api = ctx.require(kineticRef);
  return { api, clips: requireClips(api, ctx.require(projectRef).store.getState(), ids) };
}

/** Fails with `kinetic.not_found` when none of the clips has any of these animations. */
function requireAnimation(clips: readonly Clip[], ids: readonly string[]) {
  const has = (clip: Clip) => animationsOf(clip).some(({ id }) => ids.includes(id));
  if (!clips.some(has)) throw notFound();
}

/** Puts a text animation on text clips. */
export const addAnimation = defineCommand({
  id: "kinetic.add",
  label: "Add text animation",
  description: `Puts a text animation on text clips, in one step: the words move by letter, word, line or whole ("by"; spaces don't count) as the clip starts ("start"), ends ("end") or all along ("loop"). "preset" is one of kinetic_list_presets; what you leave out is its own. "duration" is of the whole animation, however many pieces (a loop: one turn); left out, each piece of a start or end takes the preset's time, the whole at least ${microsToSeconds(newLength.least)} s and at most ${newLength.most * 100} % of each clip, and a loop turns once in the preset's own time, whatever the words and the clip. Times are microseconds. Animations stack (at most ${most} on a text) and add up with each other, with motion_set (the clip's In, Out and Loop) and with keyframes. Fails with kinetic.clip_not_found, kinetic.not_text, kinetic.unknown_preset, kinetic.wrong_when (a loop preset as a start or end or the other way, or "ease" on a loop), kinetic.too_many, kinetic.invalid_value or keyframe.unknown_curve, changing nothing. Returns { animationId, clips }: the id is the same on all the clips.`,
  undoable: true,
  input: z.object({ clipIds, preset: z.string(), when: textWhen, ...values }),
  run(ctx, { clipIds: ids, ease, ...input }) {
    const { api, clips } = picked(ctx, ids);
    const animationId = createId("textanim");
    const change = { op: "add", id: animationId, ...input, ease: easeAsked(ctx, ease) } as const;
    const lists = clips.map((clip) => [clip, changedAnimations(api, clip, change)] as const);
    return { animationId, clips: write(ctx, lists) };
  },
});

/** Changes one text animation of clips. */
export const changeAnimation = defineCommand({
  id: "kinetic.change",
  label: "Change text animation",
  description:
    'Changes one text animation, by its "animationId" (see project_get_state: a text clip\'s props.animations), on the clips that have it, in one step; the rest stays and clips without it are left out. A "preset" or "when" other than the one it has starts it over, keeping only its id and delay; giving the one it has changes nothing. "on" false keeps it without playing it. "rest" is the stillness between a loop\'s turns, microseconds, null for none. Units, times and "duration" (of the whole animation) are as in kinetic_add. On a piece of a split clip, another preset or when, or a given duration or delay, makes the animation whole again. Fails with kinetic.clip_not_found, kinetic.not_text, kinetic.not_found (no clip has it), kinetic.unknown_preset, kinetic.wrong_when ("ease" on a loop, "rest" on a start or end, a preset that can\'t play then), kinetic.invalid_value or keyframe.unknown_curve, changing nothing. Returns { clips }: the ids of those that changed.',
  undoable: true,
  input: z.object({
    clipIds,
    animationId: z.string(),
    preset: z.string().optional(),
    when: textWhen.optional(),
    ...values,
    on: z.boolean().optional(),
    rest: wait.nullable().optional(),
  }),
  run(ctx, { clipIds: ids, animationId, ease, ...input }) {
    const { api, clips } = picked(ctx, ids);
    requireAnimation(clips, [animationId]);
    const change = { op: "change", id: animationId, ...input, ease: easeAsked(ctx, ease) } as const;
    const lists = clips.map((clip) => [clip, changedAnimations(api, clip, change)] as const);
    return { clips: write(ctx, lists) };
  },
});

/** Removes text animations from clips. */
export const removeAnimations = defineCommand({
  id: "kinetic.remove",
  label: "Remove text animation",
  description:
    'Removes text animations from text clips, in one step: those of "animationIds", or all of them when it is left out. Clips without them are left out. Fails with kinetic.clip_not_found, kinetic.not_text or kinetic.not_found (ids given, and no clip has any), changing nothing. Returns { clips }: the ids of those that changed.',
  undoable: true,
  input: z.object({ clipIds, animationIds: z.array(z.string()).min(1).optional() }),
  run(ctx, { clipIds: ids, animationIds }) {
    const { api, clips } = picked(ctx, ids);
    if (animationIds) requireAnimation(clips, animationIds);
    const change = { op: "remove", ids: animationIds } as const;
    const lists = clips.map((clip) => [clip, changedAnimations(api, clip, change)] as const);
    return { clips: write(ctx, lists) };
  },
});
