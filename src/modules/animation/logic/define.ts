import type { KeyOwnerKind, KeyTarget } from "../animation.types";

/** Declares values of a clip that can be keyed; contribute it to `keyTargets`. */
export function defineKeyTarget(target: KeyTarget): KeyTarget {
  return target;
}

/** Declares a kind of thing that can hold keys; contribute it to `keyOwners`. */
export function defineKeyOwner(kind: KeyOwnerKind): KeyOwnerKind {
  return kind;
}
