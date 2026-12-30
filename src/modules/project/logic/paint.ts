// Making two unlike paints alike, so they can be blended member by member.
import type { Gradient, GradientStop, KeyValue, Paint } from "../project.types";
import { mixed } from "./mixed";

/** What two colors are matched as: neither has a shape of its own. */
const FLAT: Gradient = {
  type: "linear",
  angle: 0,
  stops: [
    { at: 0, color: "#000000", opacity: 1 },
    { at: 1, color: "#000000", opacity: 1 },
  ],
};

/** A color in the shape of `shape`; a gradient as it is. */
function shaped(paint: Paint, shape: Gradient): Gradient {
  if (typeof paint !== "string") return paint;
  const stops = shape.stops.map(({ at }) => ({ at, color: paint, opacity: 1 }));
  return { ...shape, stops };
}

/** The same gradient with `count` stops: the widest gap is halved, with the color it has there. */
function withStops(stops: readonly GradientStop[], count: number): GradientStop[] {
  const out = [...stops].sort((a, b) => a.at - b.at);
  const gap = (i: number) => out[i + 1]!.at - out[i]!.at;
  while (out.length < count) {
    let widest = 0;
    for (let i = 1; i < out.length - 1; i++) if (gap(i) > gap(widest)) widest = i;
    const [a, b] = [out[widest]!, out[widest + 1]!] as unknown as KeyValue[];
    out.splice(widest + 1, 0, mixed(a!, b!, 0.5) as unknown as GradientStop);
  }
  return out;
}

/** Two unlike paints as gradients of one shape, ready to blend member by member. */
export function matchPaints(a: Paint, b: Paint): readonly [Gradient, Gradient] {
  const shape = typeof a !== "string" ? a : typeof b !== "string" ? b : FLAT;
  const [x, y] = [shaped(a, shape), shaped(b, shape)];
  const count = Math.max(x.stops.length, y.stops.length);
  return [
    { ...x, stops: withStops(x.stops, count) },
    { ...y, stops: withStops(y.stops, count) },
  ];
}
