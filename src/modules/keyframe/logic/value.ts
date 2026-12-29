import { roundTo } from "@/core";
import type { NumberKeyField } from "@/modules/animation";
import { fromDisplay, toDisplay } from "@/modules/element";
import { inRange } from "@/modules/project";
import { keyframeConfig } from "../keyframe.config";

const { pxPerStep, stepsAcross, decimals, shownDecimals } = keyframeConfig.cell;

/** A stored number as it reads, without its unit: "240", "-50" for a pan to the left. */
export const numberText = (value: number, display: NumberKeyField["display"]): string =>
  String(roundTo(toDisplay(value, display), shownDecimals));

/**
 * The number to store for one typed as it is shown, its unit or not, with a point or a comma, brought
 * into the field's range (by whole turns where it wraps). Undefined for text that isn't a number.
 */
export function typedNumber(text: string, field: NumberKeyField): number | undefined {
  const unit = field.display?.unit ?? "";
  const typed = text.trim();
  const digits = (unit && typed.endsWith(unit) ? typed.slice(0, -unit.length) : typed).trim();
  const shown = Number(digits.replace(",", "."));
  if (digits === "" || !Number.isFinite(shown)) return undefined;
  return inRange(field, fromDisplay(shown, field.display));
}

/** What one step of a drag adds, in stored units: the field's own, or a round one from its range (1 as shown without one). */
function stepOf({ display, min = -Infinity, max = Infinity }: NumberKeyField): number {
  if (display?.step) return display.step;
  const across = Math.abs(toDisplay(max - min, display)) / stepsAcross;
  return Math.abs(fromDisplay(Math.min(1, 10 ** Math.floor(Math.log10(across || 1))), display));
}

/** The number a drag of `dx` px gives: whole steps from where it began, kept in the field's range. */
export function draggedNumber(start: number, dx: number, field: NumberKeyField): number {
  const steps = Math.round(dx / pxPerStep);
  if (steps === 0) return start;
  const step = stepOf(field);
  return inRange(field, roundTo((Math.round(start / step) + steps) * step, decimals));
}
