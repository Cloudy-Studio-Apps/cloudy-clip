import { z } from "zod";
import { commandTool, defineMcpTool, textResult } from "@/core";
import { keyframeRef } from "@/modules/keyframe";
import { projectRef, type KeyEase } from "@/modules/project";
import { motionPart, setMotion, staggerMotion } from "./motion.commands";
import { convertMotion } from "./motion.convert.command";
import { motionRef } from "./motion.ref";

/** Lists the presets, so an agent knows what `motion_set` accepts. */
const listPresets = defineMcpTool({
  name: "motion_list_presets",
  readOnly: true,
  description:
    'Lists the presets motion_set takes, or only those of a "part": id, name, category ("move" moves the clip, "mask" uncovers it bit by bit, "effect" redraws it, "space" turns it in 3D like a card), the parts each can be (an Out plays the In backwards), the JSON schema of its options with their ranges, their default values for the format of your open composition (a distance or amount of 1 is 100 %; "direction" is the side the clip comes from as an In and goes to as an Out, so Rise with "down" comes up from below), its default length in microseconds (a loop: one turn) and the default curves of its In and Out (a curve\'s id, or the curve).',
  input: z.object({ part: motionPart.optional() }),
  handler({ part }, ctx) {
    const api = ctx.require(motionRef);
    const { curves } = ctx.require(keyframeRef);
    const format = ctx.require(projectRef).view.formatFor(ctx.caller.key);
    const nameOf = (ease: KeyEase) => curves.nameOf(ease)?.id ?? ease;
    return textResult(
      api.list(part).map((preset) => ({
        id: preset.id,
        name: preset.name,
        category: preset.category,
        parts: preset.parts,
        options: z.toJSONSchema(api.optionsSchema(preset), { io: "input", unrepresentable: "any" }),
        defaults: preset.defaults(format),
        duration: preset.duration,
        ...(preset.ease && {
          ease: { in: nameOf(preset.ease.in), out: nameOf(preset.ease.out) },
        }),
      })),
    );
  },
});

/** Agents animate clips with the same commands as the Animation tab. */
export const motionMcpTools = [
  commandTool(setMotion, { name: "motion_set" }),
  commandTool(staggerMotion, { name: "motion_stagger" }),
  commandTool(convertMotion, { name: "motion_convert" }),
  listPresets,
];
