// The values written along the graph's left edge.
import { fromDisplay, toDisplay } from "@/modules/element";
import { keyframeConfig } from "../keyframe.config";
import type { AxisMark, ShownCurve } from "../keyframe.graph.types";
import { formatValue } from "./format";

/** The smallest difference a label can show: closer marks would read the same. */
const LEAST_SHOWN = 10 ** -keyframeConfig.cell.shownDecimals;

/**
 * The round numbers from `low` to `high`, over `height` px, at least `tickMinPx` apart and never less
 * than `least` from each other.
 */
export function ticks(
  low: number,
  high: number,
  height: number,
  least = LEAST_SHOWN,
): readonly number[] {
  const { tickMinPx, tickSteps } = keyframeConfig.graph;
  const wanted = Math.max(((high - low) / height) * tickMinPx, least);
  const power = 10 ** Math.floor(Math.log10(wanted));
  const step = (tickSteps.find((s) => s * power >= wanted) ?? tickSteps.at(-1)!) * power;
  const first = Math.ceil(low / step);
  const count = Math.max(0, Math.floor(high / step) - first + 1);
  return Array.from({ length: count }, (_, i) => (first + i) * step);
}

/** The marks of a curve's heights: as its view shows them, or where they count keys "key 1". */
export function axisMarks({ field, track, scale, view }: ShownCurve, height: number): AxisMark[] {
  const read = view.shows(field);
  if (!read) {
    return ticks(scale.low, scale.high, height, 1)
      .filter((i) => i >= 0 && i < track.keys.length)
      .map((i) => ({ y: scale.toY(i), label: `key ${i + 1}`, strong: false }));
  }
  const { display } = read;
  const [low, high] = [toDisplay(scale.low, display), toDisplay(scale.high, display)];
  return ticks(low, high, height).map((shown) => {
    const value = fromDisplay(shown, display);
    return {
      y: scale.toY(value),
      label: formatValue(value, read) + view.per,
      strong: view.zero && value === 0,
    };
  });
}
