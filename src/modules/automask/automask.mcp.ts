import { z } from "zod";
import { commandTool, defineMcpTool, textResult, type Micros } from "@/core";
import { projectRef, sourceSpan, speedOf, timeOfContent, type Clip } from "@/modules/project";
import { addAutoMask, setAutoOptions, setAutoPrompt, trackAutoMask } from "./automask.commands";
import { automaskRef } from "./automask.ref";

/** The timeline time the clip plays file time `source` at (not clamped to the clip). */
function timelineTime(clip: Clip, source: Micros): Micros {
  const played = speedOf(clip).reversed
    ? clip.sourceIn + sourceSpan(clip) - source
    : source - clip.sourceIn;
  return timeOfContent(clip, (clip.animationOrigin ?? 0) + played);
}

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

/** Agents click on objects and track them with the same commands as the user. */
export const automaskMcpTools = [
  commandTool(addAutoMask, { name: "automask_add" }),
  commandTool(setAutoPrompt, { name: "automask_set_prompt" }),
  commandTool(setAutoOptions, { name: "automask_set_options" }),
  commandTool(trackAutoMask, { name: "automask_track" }),
  status,
];
