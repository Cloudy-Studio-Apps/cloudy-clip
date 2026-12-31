import { z } from "zod";
import { commandTool, defineMcpTool, errorResult, textResult, toAppError } from "@/core";
import { projectRef } from "@/modules/project";
import {
  addAutoMask,
  cancelAutoMask,
  setAutoOptions,
  setAutoPrompt,
  trackAutoMask,
} from "./automask.commands";
import { lookAtMask } from "./automask.look";
import { toPath } from "./automask.path.commands";
import { automaskRef } from "./automask.ref";
import { timelineTime } from "./logic/time";

/** Every auto mask with where its work is, and the stretches that need a look. */
const status = defineMcpTool({
  name: "automask_status",
  readOnly: true,
  input: z.object({}),
  description:
    'Returns { masks } of every auto mask: clipId, maskId, name, state ("untracked", "tracking", "refining", "changed", "ready" or "failed"), progress (0..1), error, range (file microseconds, or null) and problems: stretches the model lost the object ("lost") or is not sure of ("unsure"), each with from/to in file time ("source") and in timeline time ("timeline"). Fix a problem with automask_set_prompt on a frame inside it.',
  handler(_input, ctx) {
    const { clips } = ctx.require(projectRef).store.getState();
    const jobs = ctx.require(automaskRef).status.getState().masks;
    const masks = Object.values(clips).flatMap((clip) =>
      (clip.maskOrder ?? []).flatMap((maskId) => {
        const mask = clip.masks?.[maskId];
        if (mask?.shape.kind !== "auto") return [];
        const job = jobs[`${clip.id}/${maskId}`];
        return [
          {
            clipId: clip.id,
            maskId,
            name: mask.name,
            state: job?.state ?? "untracked",
            progress: job?.progress ?? 0,
            ...(job?.error !== undefined && { error: job.error }),
            range: mask.shape.range,
            problems: (job?.problems ?? []).map((p) => {
              const [a, b] = [timelineTime(clip, p.from), timelineTime(clip, p.to)];
              return {
                kind: p.kind,
                source: { from: p.from, to: p.to },
                timeline: { from: Math.min(a, b), to: Math.max(a, b) },
              };
            }),
          },
        ];
      }),
    );
    return textResult({ masks });
  },
});

/** The frame as the picking view shows it: an image with the mask painted over it. */
const look = defineMcpTool({
  name: "automask_look",
  readOnly: true,
  input: z.object({
    clipId: z.string(),
    maskId: z.string(),
    at: z.number().int().min(0).optional().describe("Timeline microseconds; default your playhead"),
    view: z.enum(["overlay", "matte", "cutout", "outline"]).optional(),
  }),
  description:
    'Returns an image of an auto mask\'s frame at "at" (timeline microseconds; your playhead by default), painted as the picking view shows it: "overlay" (default: the mask tinted, with the clicks as green + and red -), "matte" (white on black), "cutout" (the picture over a checkerboard) or "outline" (its edge). Also { time, coverage, box }: the share of the picture the mask covers (0..1) and the box around it in output px (null with no mask). A clip with turn, tilt or depth is shown flat, as without them: automask_set_prompt takes points of this picture as they are, and box is in it too. Works on any clicked or tracked frame, so before the mask is tracked too; a frame with neither shows the picture alone. Neither your playhead nor the preview moves, and a capture never shows it. Fails with automask.clip_not_found, automask.not_found, automask.not_media and automask.off_picture (its animation hides the clip then).',
  async handler({ clipId, maskId, at, view }, ctx) {
    try {
      const { data, ...info } = await lookAtMask(ctx, clipId, maskId, at, view ?? "overlay");
      return {
        content: [
          { type: "image", data, mimeType: "image/png" },
          { type: "text", text: JSON.stringify(info) },
        ],
      };
    } catch (error) {
      return errorResult(toAppError(error));
    }
  },
});

/** Agents click on objects and track them with the same commands as the user. */
export const automaskMcpTools = [
  commandTool(addAutoMask, { name: "automask_add" }),
  commandTool(setAutoPrompt, { name: "automask_set_prompt" }),
  commandTool(setAutoOptions, { name: "automask_set_options" }),
  commandTool(trackAutoMask, { name: "automask_track" }),
  commandTool(cancelAutoMask, { name: "automask_cancel", writes: true }),
  commandTool(toPath, { name: "automask_to_path" }),
  status,
  look,
];
