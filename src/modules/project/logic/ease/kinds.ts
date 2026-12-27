import type { KeyEase } from "../../project.types";
import { bezier } from "./bezier";
import { curve } from "./curve";
import type { EaseKind } from "./ease.types";
import { named } from "./named";
import { hold, linear } from "./plain";
import { spring } from "./spring";
import { steps } from "./steps";
import { value } from "./value";

/**
 * Every kind of curve. Closed on purpose: a project plays without any addon, so addons bring
 * curves as data. The compiler refuses a new kind until it is here.
 */
export const EASE_KINDS: { [K in KeyEase["kind"]]: EaseKind<Extract<KeyEase, { kind: K }>> } = {
  linear,
  hold,
  bezier,
  named,
  value,
  spring,
  steps,
  curve,
};
