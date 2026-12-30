import { hexToHsv } from "../lib/color";
import { kitConfig } from "./kit.config";
import type { GradientValue, GradientValueStop, PaintValue } from "./kit.types";

function rgba({ color, opacity }: GradientValueStop): string {
  const n = parseInt(color.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${opacity})`;
}

/** The stops left to right, as a CSS gradient for a bar. */
export function barBackground(stops: readonly GradientValueStop[]): string {
  const sorted = [...stops].sort((a, b) => a.at - b.at);
  return `linear-gradient(90deg, ${sorted.map((s) => `${rgba(s)} ${s.at * 100}%`).join(", ")})`;
}

const hex = (value: number) => Math.round(value).toString(16).padStart(2, "0");

/** The color a share `p` of the way from `#rrggbb` `a` to `b`. */
function mixColor(a: string, b: string, p: number): string {
  const channel = (color: string, shift: number) => (parseInt(color.slice(1), 16) >> shift) & 255;
  const mix = (shift: number) =>
    hex(channel(a, shift) + (channel(b, shift) - channel(a, shift)) * p);
  return `#${[16, 8, 0].map(mix).join("")}`;
}

/** The one color that stands for a paint: itself, or its gradient's leftmost stop. */
export function colorOf(value: PaintValue): string {
  if (typeof value === "string") return value;
  return value.stops.reduce((first, s) => (s.at < first.at ? s : first)).color;
}

/** A new gradient from a color: to a darker shade of it, or a lighter one when it is dark. */
export function gradientFrom(color: string): GradientValue {
  const { shade, darkBelow } = kitConfig.paint;
  const end = hexToHsv(color).v < darkBelow ? "#ffffff" : "#000000";
  return {
    type: "linear",
    angle: 0,
    stops: [
      { at: 0, color, opacity: 1 },
      { at: 1, color: mixColor(color, end, shade), opacity: 1 },
    ],
  };
}

/** A new stop at `at` with the color the bar shows there, so adding one changes nothing yet. */
export function stopAt(stops: readonly GradientValueStop[], at: number): GradientValueStop {
  const sorted = [...stops].sort((a, b) => a.at - b.at);
  const after = sorted.findIndex((s) => s.at >= at);
  const b = sorted[after === -1 ? sorted.length - 1 : after]!;
  const a = sorted[Math.max(0, after === -1 ? sorted.length - 1 : after - 1)]!;
  const p = b.at === a.at ? 0 : (at - a.at) / (b.at - a.at);
  const color = mixColor(a.color, b.color, p);
  return { at, color, opacity: a.opacity + (b.opacity - a.opacity) * p };
}
