import type { KeyField } from "@/modules/animation";
import { toDisplay } from "@/modules/element";
import type { KeyValue } from "@/modules/project";

/**
 * A value as a row shows it, like the inspector: "240 px", "85 %", "90°", "1.5x", "On", "#ff8800", an
 * enum's label; plain objects and lists are "Shape". Numbers show at most two decimals.
 */
export function formatValue(value: KeyValue, field: Pick<KeyField, "display" | "labels">): string {
  if (typeof value === "number") {
    const shown = Math.round(toDisplay(value, field.display) * 100) / 100;
    const unit = field.display?.unit;
    if (!unit) return String(shown);
    return unit === "°" || unit === "x" ? `${shown}${unit}` : `${shown} ${unit}`;
  }
  if (typeof value === "boolean") return value ? "On" : "Off";
  if (typeof value !== "string") return "Shape";
  return field.labels && Object.hasOwn(field.labels, value) ? field.labels[value]! : value;
}
