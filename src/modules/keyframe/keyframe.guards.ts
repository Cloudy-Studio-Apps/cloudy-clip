import { z } from "zod";
import { EASE_KINDS, projectConfig, type KeyEase, type KeyValue } from "@/modules/project";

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
export const FIRST_EASE_HELP = `A field's first key eases (the preset "${projectConfig.ease.first}": it starts and stops softly), or moves evenly for volume, pan and speed, and keys added after it carry its curve on`;

/** Every curve a key can take, for the descriptions of the commands that set one. */
export const EASE_HELP = `{kind:"linear"}, {kind:"hold"}, {kind:"bezier",x1,y1,x2,y2} (x from 0 to 1, y free), {kind:"named",name:"bounce"|"elastic"}, {kind:"spring",bounces,decay} (${ranges("spring")}; swings past the value and settles on it), {kind:"steps",count} (${ranges("steps")}, whole; equal jumps), {kind:"curve",parts:[{x1,y1,x2,y2,x,y}]} (at most ${projectConfig.ease.maxParts} beziers end to end from (0,0), each ending at its x,y and the last at (1,1)) or, on number fields only, {kind:"value",x1,v1,x2,v2} (a bezier, x1 and x2 from 0 to 1, whose v1 and v2 are in the field's own units, measured from this key's value and from the next key's)`;
