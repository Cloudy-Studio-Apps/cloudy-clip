import type { PaintValue } from "@/ui";
import { inspectorConfig } from "../inspector.config";

/** `list` with `color` first: a repeat moves to the front (case ignored), and the list is capped at `max`. */
export function pushRecent(
  list: readonly string[],
  color: string,
  max: number = inspectorConfig.recents.most,
): string[] {
  const lower = color.toLowerCase();
  return [lower, ...list.filter((item) => item.toLowerCase() !== lower)].slice(0, max);
}

/**
 * The color picked in a change of a paint: the plain color, or that of the one stop whose color
 * changed. The same color, a switch of kind and a stop added or removed pick none.
 */
export function pickedColor(from: PaintValue, to: PaintValue): string | undefined {
  if (typeof from === "string" || typeof to === "string") {
    return typeof from === typeof to && from !== to ? (to as string) : undefined;
  }
  if (from.stops.length !== to.stops.length) return undefined;
  const changed = to.stops.filter((stop, i) => stop.color !== from.stops[i]!.color);
  return changed.length === 1 ? changed[0]!.color : undefined;
}
