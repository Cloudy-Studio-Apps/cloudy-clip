import { kitConfig } from "./kit.config";

/** A number brought to its nearest step and into its range. */
export function toStep(
  value: number,
  { min, max, step }: { min: number; max: number; step: number },
): number {
  const snapped = Math.round(value / step) * step;
  return Math.min(max, Math.max(min, Number(snapped.toFixed(kitConfig.number.decimals))));
}
