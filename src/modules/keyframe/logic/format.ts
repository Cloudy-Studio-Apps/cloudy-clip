import { shortcutOf } from "@/core";
import type { KeyField } from "@/modules/animation";
import type { KeyValue } from "@/modules/project";
import type { KeyActionSpec } from "../keyframe.actions.types";
import { numberText } from "./value";

/** Units written against their number. */
const ATTACHED = ["°", "x", "×"];

/**
 * A value as a row shows it, like the inspector: "240 px", "85 %", "90°", "1.5x", "1.2×", "-50 L", "On", "#ff8800", an
 * enum's label; plain objects and lists are "Shape". `decimals` is the most a number shows (a box's by default).
 */
export function formatValue(
  value: KeyValue,
  field: Pick<KeyField, "display" | "labels">,
  decimals?: number,
): string {
  if (typeof value === "number") {
    const shown = numberText(value, field.display, decimals);
    const { unit, sides } = field.display ?? {};
    const suffix = sides ? sides[Math.sign(value) + 1] : unit;
    if (!suffix) return shown;
    return ATTACHED.includes(suffix) ? `${shown}${suffix}` : `${shown} ${suffix}`;
  }
  if (typeof value === "boolean") return value ? "On" : "Off";
  if (typeof value !== "string") return "Shape";
  return field.labels && Object.hasOwn(field.labels, value) ? field.labels[value]! : value;
}

/** The shortcut an action shows, as it reads ("Ctrl+C"): the first of its own, if it has any. */
export function actionShortcut({ shortcuts: [shown] = [] }: KeyActionSpec): string | undefined {
  return shown && shortcutOf(shown);
}
