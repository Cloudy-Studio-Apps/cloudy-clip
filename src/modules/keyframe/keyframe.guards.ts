import { z } from "zod";
import { CommandFailure, type CommandContext } from "@/core";
import { EASE_KINDS, keyEase, projectConfig, type KeyEase, type KeyValue } from "@/modules/project";
import { keyframeRef } from "./keyframe.ref";

/** A time in microseconds, from 0. */
export const time = z.number().int().min(0).describe("Microseconds");

/** What can be an owner, in words, for the descriptions. `sound`'s paths are text: it needs this module. */
export const OWNER_HELP =
  "a clip id, an audio track id (mix.volumeDb) or a composition id (master.volumeDb)";

/** Whose keys a command is about. */
export const ownerId = z.string().describe(`What holds the keys: ${OWNER_HELP}`);

/** One key, as the commands name it. */
export const keyRef = z.object({
  ownerId,
  path: z.string().describe('The field, e.g. "transform.x"'),
  keyId: z.string(),
});

/** Which sides of a key: into it, out of it, or both. */
export const keySides = z.enum(["in", "out", "both"]);

/**
 * A value a key can hold. Not `project`'s recursive schema, which tools could only describe with
 * references: what a list or an object holds is checked by `checkKeyValue`.
 */
export const keyValue = z
  .union([
    z.number(),
    z.string(),
    z.boolean(),
    z.array(z.unknown()),
    z.record(z.string(), z.unknown()),
  ])
  .describe("What the field takes, as keyframe_list_fields says") as z.ZodType<KeyValue>;

/** The numbers of a kind of curve with their ranges, in words. */
const ranges = (kind: KeyEase["kind"]) =>
  Object.entries(EASE_KINDS[kind].params)
    .map(([name, { min, max }]) => `${name} ${min} to ${max}`)
    .join(", ");

/** How a field that gets its first key moves, for the descriptions of the commands that add keys. */
export const FIRST_EASE_HELP = `A field's first key eases (the preset "${projectConfig.ease.first}": it starts and stops softly), moves evenly for volume, pan and speed, or has no curve on a "step" field, whose values jump, and keys added after it carry its curve on`;

/** What an edit of keys does to the smooth ones, for the tools' texts. */
export const SMOOTH_HELP =
  'A "smooth" key the edit takes out of line stays smooth: its handles turn so the value goes through it at one speed, which changes its own curve or that of the key before it, or both, also where neither is named here. Beside a curve without handles (hold, bounce…) it loses "smooth" instead.';

/** What happens to the last key's curve, for the descriptions of the commands that change curves. */
export const LAST_EASE_HELP =
  "The last key's own curve, used once a key is added after it, follows the curve before it while the two are the same.";

/** Every curve a key can take, for the descriptions of the commands that set one. */
export const EASE_HELP = `a curve's id (keyframe_list_eases lists them: the built-in presets, those of addons and the user's saved curves; "in" starts slowly and "out" ends slowly, the opposite ends of keyframe_ease_keys' sides), {kind:"linear"}, {kind:"hold",at} (${ranges("hold")}: the part of the time at which it jumps to the next value; left out it is 1, at the next key), {kind:"bezier",x1,y1,x2,y2} (x from 0 to 1, y free), {kind:"named",name:"bounce"|"elastic"}, {kind:"spring",bounces,decay} (${ranges("spring")}; swings past the value and settles on it), {kind:"steps",count} (${ranges("steps")}, whole; equal jumps), {kind:"curve",parts:[{x1,y1,x2,y2,x,y}]} (at most ${projectConfig.ease.maxParts} beziers end to end from (0,0), each ending at its x,y and the last at (1,1)) or, on number fields only, {kind:"value",x1,v1,x2,v2} (a bezier, x1 and x2 from 0 to 1, whose v1 and v2 are in the field's own units, measured from this key's value and from the next key's)`;

/** A curve's id or a curve. Any text passes, so an unknown id fails with its own code. A union alone answers "Invalid input": this says what is wrong with the curve. */
export const presetOrEase = z.union([z.string(), keyEase], {
  error: (issue) =>
    issue.code === "invalid_union"
      ? issue.errors[1]
          ?.map((i) => [i.path.join("."), i.message].filter(Boolean).join(": "))
          .join("; ")
      : undefined,
});

/** The curve a caller asked for, an id read as its curve, or `keyframe.unknown_curve`. */
export function askedEase(
  ctx: Pick<CommandContext, "require">,
  ease: string | KeyEase | undefined,
): KeyEase | undefined {
  if (typeof ease !== "string") return ease;
  const preset = ctx.require(keyframeRef).curves.ease(ease);
  if (preset) return preset;
  throw new CommandFailure(
    "keyframe.unknown_curve",
    `There is no curve "${ease}": keyframe_list_eases lists them`,
    { ease },
  );
}
