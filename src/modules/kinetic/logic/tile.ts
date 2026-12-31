/** What a tile of Add shows: the time of its animation, and whether its words are dark. */
import { MICROS_PER_SECOND, type Micros } from "@/core";
import type { Paint } from "@/modules/project";
import type { TextWhen } from "@/modules/text";
import { normalizeHex } from "@/ui";
import { kineticConfig } from "../kinetic.config";

const { hold, dark } = kineticConfig.tile;
const rest = hold * MICROS_PER_SECOND;

/** A start or an end rests before and after it plays. */
const edge = (played: number, duration: Micros) =>
  Math.min(duration, Math.max(0, (played % (duration + 2 * rest)) - rest));

/** The time of its animation a tile shows, `played` µs after it started. */
export const TILE_CLOCKS: Record<TextWhen, (played: number, duration: Micros) => number> = {
  start: edge,
  end: edge,
  loop: (played, duration) => played % duration,
};

/** How light a "#rrggbb" color looks, 0 to 1. */
function lightness(color: string): number {
  const hex = normalizeHex(color) ?? "#ffffff";
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/** Whether words filled with this are dark: a gradient goes by the middle of its stops. */
export function isDarkPaint(paint: Paint): boolean {
  const colors = typeof paint === "string" ? [paint] : paint.stops.map(({ color }) => color);
  return colors.reduce((sum, color) => sum + lightness(color), 0) / colors.length < dark;
}
