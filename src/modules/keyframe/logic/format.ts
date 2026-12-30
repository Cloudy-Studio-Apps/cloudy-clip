import { formatTimecode, shortcutOf, type Micros } from "@/core";
import type { KeyField } from "@/modules/animation";
import type { KeyValue } from "@/modules/project";
import type { KeyActionSpec } from "../keyframe.actions.types";
import { numberText } from "./value";

/** Units written against their number. */
const ATTACHED = ["°", "x", "×"];

/**
 * A value as a row shows it, like the inspector: "240 px", "85 %", "90°", "1.5x", "1.2×", "-50 L", "On", "#ff8800", an
 * enum's label; plain objects and lists are "Shape". `inRow` as in `numberText`.
 */
export function formatValue(
  value: KeyValue,
  field: Pick<KeyField, "display" | "labels">,
  inRow?: boolean,
): string {
  if (typeof value === "number") {
    const shown = numberText(value, field.display, inRow);
    const { unit, sides } = field.display ?? {};
    const suffix = sides ? sides[Math.sign(value) + 1] : unit;
    if (!suffix) return shown;
    return ATTACHED.includes(suffix) ? `${shown}${suffix}` : `${shown} ${suffix}`;
  }
  if (typeof value === "boolean") return value ? "On" : "Off";
  if (typeof value !== "string") return "Shape";
  return field.labels && Object.hasOwn(field.labels, value) ? field.labels[value]! : value;
}

/** The readout's parts, set well apart. */
export const readoutText = (...parts: string[]): string => parts.join("   ");

/** A time on the timeline and what is there, for the readout: "00:02.20   520 px". */
export const momentText = (time: Micros, value?: string): string =>
  readoutText(formatTimecode(time), ...(value === undefined ? [] : [value]));

/** The shortcut an action shows, as it reads ("Ctrl+C"): the first of its own, if it has any. */
export function actionShortcut({ shortcuts: [shown] = [] }: KeyActionSpec): string | undefined {
  return shown && shortcutOf(shown);
}
