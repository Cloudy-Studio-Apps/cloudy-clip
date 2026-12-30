import { clamp, roundTo } from "@/core";
import type { NumberKeyField } from "@/modules/animation";
import { fromDisplay, toDisplay } from "@/modules/element";
import { inRange, kindOf, type KeyEase } from "@/modules/project";
import { keyframeConfig } from "../keyframe.config";

const { stepsAcross, decimals, shownDecimals, rowDecimals, rowLarge } = keyframeConfig.cell;

/**
 * The numbers of a curve as they show, in the order its kind lists them, each with its name and how it is
 * edited (`EaseKind.params`).
 */
export const easeNumbers = (ease: KeyEase) =>
  Object.entries(kindOf(ease).params).map(([name, param]) => {
    const stored = (ease as unknown as Readonly<Record<string, number | undefined>>)[name];
    const value = roundTo((stored ?? param.missing)!, keyframeConfig.editor.decimals);
    return { ...param, name, value };
  });

/** A stored number as it reads, without its unit: "240", "-50" for a pan to the left. `inRow`, a large one has fewer decimals. */
export function numberText(
  value: number,
  display: NumberKeyField["display"],
  inRow = false,
): string {
  const shown = toDisplay(value, display);
  return String(roundTo(shown, inRow && Math.abs(shown) >= rowLarge ? rowDecimals : shownDecimals));
}

/**
 * The number to store for one typed as it is shown, with a point or a comma and its unit or not, brought
 * into the field's range (by whole turns where it wraps). A side typed after it ("50 L") decides its sign. Undefined for text that isn't a number.
 */
export function typedNumber(
  text: string,
  field: Pick<NumberKeyField, "display" | "min" | "max" | "wrap">,
): number | undefined {
  const { unit, sides = [] } = field.display ?? {};
  const typed = text.trim();
  const ends = (end: string | undefined) =>
    !!end && typed.toLowerCase().endsWith(end.toLowerCase());
  const side = sides.findIndex(ends);
  const suffix = side >= 0 ? sides[side]! : ends(unit) ? unit! : "";
  const digits = typed.slice(0, typed.length - suffix.length).trim();
  const number = Number(digits.replace(",", "."));
  if (digits === "" || !Number.isFinite(number)) return undefined;
  // `sides` are below zero, zero and above.
  const shown = side >= 0 ? Math.abs(number) * (side - 1) : number;
  return inRange(field, fromDisplay(shown, field.display));
}

/**
 * What one step of a field adds, in stored units: the field's own, or a round one from its range (1
 * as shown without one).
 */
export function stepOf({ display, min = -Infinity, max = Infinity }: NumberKeyField): number {
  if (display?.step) return display.step;
  const across = Math.abs(toDisplay(max - min, display)) / stepsAcross;
  return Math.abs(fromDisplay(Math.min(1, 10 ** Math.floor(Math.log10(across || 1))), display));
}

/**
 * The steps a drag from `start` has counted, stopped where they reach the end of the range, so the way
 * back begins there. A field with `wrap` has no end.
 */
export function limitSteps(start: number, dragged: number, field: NumberKeyField): number {
  const { min = -Infinity, max = Infinity, wrap } = field;
  if (wrap) return dragged;
  const step = stepOf(field);
  const from = Math.round(start / step);
  return clamp(dragged, Math.floor(min / step) - from, Math.ceil(max / step) - from);
}

/** The number a drag of so many steps gives, whole ones counted, kept in the field's range. */
export function draggedNumber(start: number, dragged: number, field: NumberKeyField): number {
  const steps = Math.round(dragged);
  if (steps === 0) return start;
  const step = stepOf(field);
  return inRange(field, roundTo((Math.round(start / step) + steps) * step, decimals));
}
