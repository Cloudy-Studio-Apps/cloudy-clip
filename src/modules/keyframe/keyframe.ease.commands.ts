import { z } from "zod";
import { CommandFailure, defineCommand } from "@/core";
import { animationRef, editKeys, invalidValue, requireOwner, trackAt } from "@/modules/animation";
import {
  EASE_PRESETS,
  keyEase,
  presetEase,
  projectRef,
  type KeyEase,
  type KeyTrack,
} from "@/modules/project";
import { OWNER_HELP, EASE_HELP, keyRef, ownerId } from "./keyframe.guards";
import { refId } from "./logic/picking";

/** A preset's id. Any text passes, so an unknown one fails with its own code; the tool lists them. */
const presetId = z.string().meta({ enum: EASE_PRESETS.map((p) => p.id) });

/** A preset or a curve. A union alone answers "Invalid input": this says what is wrong with the curve. */
const presetOrEase = z.union([presetId, keyEase], {
  error: (issue) =>
    issue.code === "invalid_union"
      ? issue.errors[1]
          ?.map((i) => [i.path.join("."), i.message].filter(Boolean).join(": "))
          .join("; ")
      : undefined,
});

/** The curve of the preset a caller named, or the failure that says where they are listed. */
function namedEase(id: string): KeyEase {
  const preset = EASE_PRESETS.find((p) => p.id === id);
  if (preset) return presetEase(preset.id);
  throw new CommandFailure(
    "keyframe.unknown_curve",
    `There is no curve "${id}": keyframe_list_eases lists them`,
    { ease: id },
  );
}

/** Sets how keys ease to the next key, or whether their handles stay in line. */
export const setEase = defineCommand({
  id: "keyframe.setEase",
  label: "Change keyframe curve",
  description: `Sets the curve of keys, each change { key: { ownerId, path, keyId }, ease?, smooth? } (owner: ${OWNER_HELP}). "ease" is how the value moves from that key to the next: a preset name (see keyframe_list_eases) or one of ${EASE_HELP}. "smooth" keeps the handles on both sides of the key in line. Fails with animation.owner_not_found, animation.key_not_found, keyframe.unknown_curve (no preset has that name) or animation.invalid_value (neither ease nor smooth, or a "value" curve on a field that isn't a number), changing nothing. Returns { changed }.`,
  undoable: true,
  input: z.object({
    changes: z
      .array(
        z.object({
          key: keyRef,
          ease: presetOrEase.optional(),
          smooth: z.boolean().optional(),
        }),
      )
      .min(1),
  }),
  async run(ctx, { changes }) {
    const asked = new Map(changes.map((change) => [refId(change.key), change]));
    const refs = changes.map(({ key }) => key);
    await editKeys(ctx, refs, ({ owner, path, track, picked }) => {
      const chosen = new Set(picked);
      const keys = track.keys.map((key) => {
        if (!chosen.has(key)) return key;
        const place = { ownerId: owner.id, keyId: key.id };
        const change = asked.get(refId({ ...place, path }))!;
        if (change.ease === undefined && change.smooth === undefined) {
          throw invalidValue(path, "needs an ease or smooth", place);
        }
        const smooth = change.smooth ?? key.smooth;
        const ease =
          typeof change.ease === "string" ? namedEase(change.ease) : (change.ease ?? key.ease);
        return {
          id: key.id,
          t: key.t,
          value: key.value,
          ...(ease && { ease }),
          ...(smooth && { smooth }),
        };
      });
      return { ...track, keys };
    });
    return { changed: changes.length };
  },
});

const loop = z.enum(["hold", "loop", "pingpong", "offset"]);

/** Sets what a field does before its first key and after its last one. */
export const setLoop = defineCommand({
  id: "keyframe.setLoop",
  label: "Set what happens outside the keyframes",
  description: `Sets what a field ("path") of an owner (${OWNER_HELP}) does "before" its first key and "after" its last one, each "hold" (keeps that key's value), "loop" (starts over), "pingpong" (plays back and forth) or "offset" (starts over from where the last lap ended, so it adds up; numbers only). Give one or both: a side left out stays as it is. Fails with animation.owner_not_found, animation.key_not_found when the field has no keys, keyframe.no_loop on a field that can't loop (speed, a volume line; "hold" always works), or animation.invalid_value with neither side, or with "offset" on a field that isn't a number, changing nothing. Returns { before, after } as they are now.`,
  undoable: true,
  input: z.object({
    ownerId,
    path: z.string(),
    before: loop.optional().describe("Before the first key"),
    after: loop.optional().describe("After the last key"),
  }),
  async run(ctx, input) {
    const { path } = input;
    const state = ctx.require(projectRef).store.getState();
    const animation = ctx.require(animationRef);
    const owner = requireOwner(animation, state, input.ownerId);
    const place = { ownerId: owner.id };
    if (!input.before && !input.after) {
      throw invalidValue(path, 'needs "before", "after" or both', place);
    }
    const track = trackAt(owner, path);
    if (!track) {
      throw new CommandFailure(
        "animation.key_not_found",
        `"${path}" has no keys on "${owner.id}": add them with keyframe_set first`,
        { ...place, path },
      );
    }
    const loops = animation.field(owner, path)?.loops !== false;
    const next: KeyTrack = { ...track };
    for (const side of ["before", "after"] as const) {
      const kind = input[side];
      if (!kind) continue;
      if (kind === "hold") {
        delete next[side];
        continue;
      }
      if (!loops) {
        throw new CommandFailure("keyframe.no_loop", `"${path}" can't loop, only hold`, {
          ...place,
          path,
        });
      }
      if (kind === "offset" && track.blend !== "number") {
        throw invalidValue(path, 'can\'t add up: "offset" is for numbers only', place);
      }
      next[side] = kind;
    }
    await animation.write(ctx, [{ ownerId: owner.id, tracks: { [path]: next } }]);
    return { before: next.before ?? "hold", after: next.after ?? "hold" };
  },
});
