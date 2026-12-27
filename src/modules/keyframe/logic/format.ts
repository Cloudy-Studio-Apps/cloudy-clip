import type { KeyField } from "@/modules/animation";
import { toDisplay } from "@/modules/element";
import type { KeyValue } from "@/modules/project";

/** Units written against their number. */
const ATTACHED = ["°", "x", "×"];

/**
 * A value as a row shows it, like the inspector: "240 px", "85 %", "90°", "1.5x", "1.2×", "-50 L", "On", "#ff8800", an
 * enum's label; plain objects and lists are "Shape". Numbers show at most two decimals.
 */
export function formatValue(value: KeyValue, field: Pick<KeyField, "display" | "labels">): string {
  if (typeof value === "number") {
    const shown = Math.round(toDisplay(value, field.display) * 100) / 100;
    const { unit, sides } = field.display ?? {};
    const suffix = sides ? sides[Math.sign(value) + 1] : unit;
    if (!suffix) return String(shown);
    return ATTACHED.includes(suffix) ? `${shown}${suffix}` : `${shown} ${suffix}`;
  }
  if (typeof value === "boolean") return value ? "On" : "Off";
  if (typeof value !== "string") return "Shape";
  return field.labels && Object.hasOwn(field.labels, value) ? field.labels[value]! : value;
}
