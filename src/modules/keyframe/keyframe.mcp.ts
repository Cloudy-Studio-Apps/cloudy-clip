import { z } from "zod";
import { commandTool, defineMcpTool, errorResult, textResult } from "@/core";
import { animationRef, requireField, requireOwner, trackAt } from "@/modules/animation";
import { projectRef } from "@/modules/project";
import { copyKeys, pasteKeys } from "./keyframe.clipboard.commands";
import { changeKeys } from "./keyframe.change.command";
import { clearKeys } from "./keyframe.commands";
import { keyframeConfig } from "./keyframe.config";
import { duplicateKeys } from "./keyframe.duplicate.command";
import { easeKeys, setEase, setLoop } from "./keyframe.ease.commands";
import { scaleKeys } from "./keyframe.scale.command";
import { setSide } from "./keyframe.side.command";
import { moveKeys, removeKeys, setKey, setKeys, setKeyValues } from "./keyframe.edit.commands";
import { OWNER_HELP, ownerId, time } from "./keyframe.guards";
import { toPoints } from "./keyframe.points.command";
import { keyframeRef } from "./keyframe.ref";
import { writeKeySpan } from "./keyframe.span.command";

/** Reads a field's value at times along the timeline. */
const sample = defineMcpTool({
  name: "keyframe_sample",
  readOnly: true,
  description: `Returns the value of a field ("path") of an owner (${OWNER_HELP}) from "from" to "to" (timeline times, microseconds) every "step" microseconds, as [{ time, value }], at most ${keyframeConfig.tools.maxSamples} samples. Works on fields with or without keys, so you can check a curve without rendering. Fails with animation.owner_not_found, animation.not_keyable or keyframe.too_many_samples.`,
  input: z.object({
    ownerId,
    path: z.string(),
    from: time,
    to: time,
    step: z.number().int().min(1),
  }),
  handler(input, ctx) {
    const animation = ctx.require(animationRef);
    const state = ctx.require(projectRef).store.getState();
    const owner = requireOwner(animation, state, input.ownerId);
    const field = requireField(animation, owner, input.path);
    const count = input.to < input.from ? 0 : Math.floor((input.to - input.from) / input.step) + 1;
    if (count > keyframeConfig.tools.maxSamples) {
      return errorResult({
        code: "keyframe.too_many_samples",
        message: `${count} samples asked, at most ${keyframeConfig.tools.maxSamples}: raise "step" or narrow the range`,
      });
    }
    return textResult(
      Array.from({ length: count }, (_, i) => {
        const at = input.from + i * input.step;
        return { time: at, value: owner.read(field, at) };
      }),
    );
  },
});

/** Lists every field of an owner that can hold keys, its own and those other modules add. */
const listFields = defineMcpTool({
  name: "keyframe_list_fields",
  readOnly: true,
  description: `Returns the fields of an owner (${OWNER_HELP}) that can hold keys, as [{ path, label, section, blend, min, max, display, values, loops, animated }]: a clip's element fields and those other modules add, like "sound.volumeDb", "sound.pan" and "speed.rate". Pass "path" to keyframe_set. "section" is where the app shows the field. "blend" is what it takes and how it moves between keys: number, color ("#rrggbb"), paint ("#rrggbb" or a gradient { type, angle, stops }), step (one of "values", or true and false without them; it jumps) or mix (plain data, blended member by member, like a path mask's whole shape at "masks.<maskId>.shape.points"). "display" { scale, unit, step } is how the app shows a number: stored × scale, with that unit; keys always take the stored number. "loops": false where keyframe_set_loop can only hold (missing means it can loop), "animated": true where it has keys (missing means none). Fields that come as a set, like each correction of a graded clip, are folded into one entry { prefix, label, fields (how many), animated (paths with keys) }: pass that prefix to list them. "prefix" keeps the paths that start with it (e.g. "transform.", "grade.nodes.<nodeId>."); "animated": true keeps only the fields with keys, none folded. Fails with animation.owner_not_found.`,
  input: z.object({
    ownerId,
    prefix: z.string().optional().describe('Only paths starting with this, e.g. "transform."'),
    animated: z.boolean().optional().describe("true: only the fields that have keys"),
  }),
  handler(input, ctx) {
    const state = ctx.require(projectRef).store.getState();
    const owner = requireOwner(ctx.require(animationRef), state, input.ownerId);
    const prefix = input.prefix ?? "";
    const rows: object[] = [];
    const folds = new Map<
      string,
      { prefix: string; label: string; fields: number; animated?: string[] }
    >();
    for (const field of owner.fields) {
      const { path, label, section, blend, min, max, display, values, loops, group } = field;
      const animated = trackAt(owner, path) !== undefined;
      if (!path.startsWith(prefix) || (input.animated && !animated)) continue;
      if (group && !input.animated && !prefix.startsWith(group.prefix)) {
        let fold = folds.get(group.prefix);
        if (!fold) {
          fold = { ...group, fields: 0 };
          folds.set(group.prefix, fold);
          rows.push(fold);
        }
        fold.fields += 1;
        if (animated) (fold.animated ??= []).push(path);
        continue;
      }
      rows.push({
        path,
        label,
        section,
        blend,
        ...(min !== undefined && { min }),
        ...(max !== undefined && { max }),
        ...(display && { display }),
        ...(values && { values }),
        ...(loops === false && { loops }),
        ...(animated && { animated }),
      });
    }
    return textResult(rows);
  },
});

/** Lists the curves by name. */
const listEases = defineMcpTool({
  name: "keyframe_list_eases",
  readOnly: true,
  description:
    'Returns every curve a key can take, in order, as [{ id, label, ease, source }]: the built-in presets ("builtin"), those of addons ("addon") and the user\'s own saved curves ("saved"). Pass an id as "ease" to keyframe_set or keyframe_set_ease, or the ease object itself. A saved curve is the user\'s own: use it, but no tool can save, rename or delete one.',
  input: z.object({}),
  handler: (_, ctx) =>
    textResult(
      ctx
        .require(keyframeRef)
        .curves.list()
        .map(({ id, label, ease, source }) => ({ id, label, ease, source })),
    ),
});

/** Agents key and edit keys with the same commands as the user. */
export const keyframeMcpTools = [
  commandTool(setKey, { name: "keyframe_set" }),
  commandTool(setKeys, { name: "keyframe_set_many" }),
  commandTool(removeKeys, { name: "keyframe_remove" }),
  commandTool(moveKeys, { name: "keyframe_move" }),
  commandTool(setKeyValues, { name: "keyframe_set_values" }),
  commandTool(changeKeys, { name: "keyframe_change" }),
  commandTool(duplicateKeys, { name: "keyframe_duplicate" }),
  commandTool(writeKeySpan, { name: "keyframe_write_span" }),
  commandTool(clearKeys, { name: "keyframe_clear" }),
  commandTool(setEase, { name: "keyframe_set_ease" }),
  commandTool(setSide, { name: "keyframe_set_side" }),
  commandTool(easeKeys, { name: "keyframe_ease_keys" }),
  commandTool(setLoop, { name: "keyframe_set_loop" }),
  commandTool(scaleKeys, { name: "keyframe_scale" }),
  commandTool(toPoints, { name: "keyframe_to_points" }),
  commandTool(copyKeys, { name: "keyframe_copy" }),
  commandTool(pasteKeys, { name: "keyframe_paste" }),
  sample,
  listFields,
  listEases,
];
