import { z } from "zod";
import { defineCommand } from "@/core";
import { animationRef } from "@/modules/animation";
import { projectRef, type ClipId } from "@/modules/project";
import { motionPart } from "./motion.commands";
import { requireClips, requirePart } from "./motion.guards";
import { motionRef } from "./motion.ref";

/** Turns a part of clips into keyframes that play the same. */
export const convertMotion = defineCommand({
  id: "motion.convert",
  label: "Convert to keyframes",
  description:
    'Turns a part ("in", "out" or "loop") of clips into keyframes that play exactly the same, to edit them one by one, in one step. The part is gone then: the keyframes don\'t follow the clip\'s ends, and only undo brings it back. Keyframes already on those fields become one movement with it. Clips without the part are left out. Fails with motion.clip_not_found, motion.unsupported, motion.no_part (none has it) or motion.not_convertible (a mask, an effect or blur, a part a transition replaces, a Freeze frame, or values keyframes can\'t hold: the message says why), changing nothing on any clip. Returns { clips, overlaps }: the ids of the clips that changed and, by clip id, the fields whose keyframes were rewritten.',
  undoable: true,
  input: z.object({ clipIds: z.array(z.string()).min(1), part: motionPart }),
  async run(ctx, { clipIds, part }) {
    const { store } = ctx.require(projectRef);
    const api = ctx.require(motionRef);
    const state = store.getState();
    const picked = requireClips(api, state, clipIds);
    // A hold has the part too, and says why it can't.
    const having = picked.filter(({ motion }) => motion?.[part]);
    const clips = having.length > 0 ? having : requirePart(picked, part);
    const made = api
      .conversions(state, clips, part)
      .map((conversion, i) => ({ id: clips[i]!.id, ...conversion }));
    // Stored as made: settling would turn their handles.
    await ctx.require(animationRef).write(
      ctx,
      made.map(({ id, tracks }) => ({ ownerId: id, tracks })),
      false,
    );
    ctx.mutate(store, (draft) => {
      for (const { id, motion } of made) {
        if (motion) draft.clips[id]!.motion = motion;
        else delete draft.clips[id]!.motion;
      }
    });
    const overlaps: Record<ClipId, string[]> = Object.fromEntries(
      made.filter((one) => one.overlaps.length > 0).map((one) => [one.id, one.overlaps]),
    );
    return { clips: made.map(({ id }) => id), overlaps };
  },
});
