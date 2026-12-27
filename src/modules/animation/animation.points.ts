import { definePoint } from "@/core";
import type { KeyOwnerKind, KeyTarget } from "./animation.types";

/** What of a clip can be keyed (the element's fields, a module's own). Keyed by `id`. */
export const keyTargets = definePoint<KeyTarget>("animation.targets", { keyOf: (t) => t.id });

/** What can hold keys: clips, which this module contributes, and others. Keyed by `kind`. */
export const keyOwners = definePoint<KeyOwnerKind>("animation.owners", { keyOf: (k) => k.kind });
