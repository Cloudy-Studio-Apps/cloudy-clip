import { z } from "zod";
import { commandTool, defineMcpTool, textResult } from "@/core";
import { keyframeRef } from "@/modules/keyframe";
import type { KeyEase } from "@/modules/project";
import { textWhen } from "@/modules/text";
import { addAnimation, changeAnimation, removeAnimations } from "./kinetic.commands";
import { kineticRef } from "./kinetic.ref";
import { playsAt } from "./logic/make";

/** Lists the presets, so an agent knows what `kinetic_add` accepts. */
const listPresets = defineMcpTool({
  name: "kinetic_list_presets",
  readOnly: true,
  description:
    'Lists the text animations kinetic_add takes, or only those that can play at "when": id, name, "whens" (start, end, loop), defaults and curves. In the defaults, "by" is what moves as one piece (spaces don\'t count), "order" which goes first ("endOrder": as an end), "overlap" 0 one at a time to 1 all together, and "each" how long one piece takes in microseconds (a loop: one turn).',
  input: z.object({ when: textWhen.optional() }),
  handler({ when }, ctx) {
    const { curves } = ctx.require(keyframeRef);
    const nameOf = (ease: KeyEase) => curves.nameOf(ease)?.id ?? ease;
    return textResult(
      ctx
        .require(kineticRef)
        .list(when)
        .map((preset) => {
          const { id, name, by, order, overlap, each, edge } = preset;
          return {
            id,
            name,
            whens: textWhen.options.filter((time) => playsAt(preset, time)),
            defaults: { by, order, endOrder: edge?.endOrder, overlap, each },
            ...(edge && { curves: { in: nameOf(edge.ease.in), out: nameOf(edge.ease.out) } }),
          };
        }),
    );
  },
});

/** Agents animate text with the same commands as the panel. */
export const kineticMcpTools = [
  commandTool(addAnimation, { name: "kinetic_add" }),
  commandTool(changeAnimation, { name: "kinetic_change" }),
  commandTool(removeAnimations, { name: "kinetic_remove" }),
  listPresets,
];
