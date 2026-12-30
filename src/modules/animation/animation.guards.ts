import { CommandFailure } from "@/core";
import {
  hexColor,
  type Keyframe,
  type KeyTrack,
  paintSchema,
  type KeyValue,
  type ProjectState,
} from "@/modules/project";
import type { AnimationApi, KeyField, KeyOwner, KeyPlace, KeyRef } from "./animation.types";
import { plainProblem } from "./logic/plain";
import { trackAt } from "./logic/track";

/** The owner, or `animation.owner_not_found`. */
export function requireOwner(api: AnimationApi, state: ProjectState, id: string): KeyOwner {
  const owner = api.owner(state, id);
  if (!owner) {
    throw new CommandFailure(
      "animation.owner_not_found",
      `Nothing with id "${id}" can hold keys: give ${api.ownerIds()}`,
      { ownerId: id },
    );
  }
  return owner;
}

/** The keyable field at a path of an owner, or `animation.not_keyable`. */
export function requireField(api: AnimationApi, owner: KeyOwner, path: string): KeyField {
  const field = api.field(owner, path);
  if (!field) {
    throw new CommandFailure(
      "animation.not_keyable",
      `"${path}" can't be keyed on "${owner.id}": keyframe_list_fields lists the paths that can`,
      { ownerId: owner.id, path },
    );
  }
  return field;
}

/** The key a reference names, with its track, or `animation.key_not_found`. */
export function requireKey(
  owner: KeyOwner,
  { path, keyId }: Pick<KeyRef, "path" | "keyId">,
): { track: KeyTrack; key: Keyframe } {
  const track = trackAt(owner, path);
  const key = track?.keys.find((k) => k.id === keyId);
  if (!track || !key) {
    throw new CommandFailure(
      "animation.key_not_found",
      `No key "${keyId}" on "${path}" of "${owner.id}"`,
      { ownerId: owner.id, path, keyId },
    );
  }
  return { track, key };
}

/** A value a key can't take: `animation.invalid_value`, with whose it is where given. */
export const invalidValue = (path: string, why: string, place?: KeyPlace) =>
  new CommandFailure("animation.invalid_value", `"${path}" ${why}`, { path, ...place });

/** Whether each kind of field may store a value: gives it as stored, or throws what `refuse` makes. */
const VALUE_CHECKS: {
  [B in KeyField["blend"]]: (
    field: Extract<KeyField, { blend: B }>,
    value: KeyValue,
    refuse: (why: string) => CommandFailure,
  ) => KeyValue;
} = {
  number({ min = -Infinity, max = Infinity }, value, refuse) {
    if (typeof value !== "number" || !Number.isFinite(value)) throw refuse("takes a number");
    if (value < min || value > max) throw refuse(`takes a number from ${min} to ${max}`);
    return value;
  },
  color(_, value, refuse) {
    const color = hexColor.safeParse(value);
    if (!color.success) throw refuse("takes a color like #ff8800");
    return color.data;
  },
  paint(_, value, refuse) {
    const paint = paintSchema.safeParse(value);
    if (!paint.success) throw refuse("takes a color like #ff8800 or a gradient");
    // `Gradient` is an interface, so TypeScript won't see it as plain data.
    return paint.data as unknown as KeyValue;
  },
  step({ values }, value, refuse) {
    if (values) {
      if (typeof value !== "string" || !values.includes(value))
        throw refuse(`takes one of ${values.join(", ")}`);
    } else if (typeof value !== "boolean") throw refuse("takes true or false");
    return value;
  },
  mix({ schema }, value, refuse) {
    const problem = plainProblem(value);
    if (problem) throw refuse(`takes plain data: ${problem}`);
    const parsed = schema.safeParse(value);
    if (parsed.success) return parsed.data;
    const { path: at, message } = parsed.error.issues[0]!;
    throw refuse(`can't take that value: ${at.length ? `${at.join(".")}: ` : ""}${message}`);
  },
};

/** The value as the field stores it (colors lower case), or `animation.invalid_value`. */
export function checkKeyValue(field: KeyField, value: KeyValue, place?: KeyPlace): KeyValue {
  const check = VALUE_CHECKS[field.blend] as (
    field: KeyField,
    value: KeyValue,
    refuse: (why: string) => CommandFailure,
  ) => KeyValue;
  return check(field, value, (why) => invalidValue(field.path, why, place));
}
