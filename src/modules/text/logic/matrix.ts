/** Canvas transforms as numbers, so a piece's place is worked out once for all the times it is painted. */
import { radians } from "@/core";
import type { UnitMove } from "../text.animation.types";
import type { Matrix } from "../text.draw.types";

export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

/** `base` with the moves inside it, the outermost first: each goes, and grows and turns about its own point. */
export function moved(base: Matrix, moves: readonly UnitMove[]): Matrix {
  return moves.reduce<Matrix>(([a, b, c, d, e, f], { x, y, scale, rotation, about }) => {
    const cos = Math.cos(radians(rotation)) * scale;
    const sin = Math.sin(radians(rotation)) * scale;
    const dx = about.x + x - (cos * about.x - sin * about.y);
    const dy = about.y + y - (sin * about.x + cos * about.y);
    return [
      a * cos + c * sin,
      b * cos + d * sin,
      c * cos - a * sin,
      d * cos - b * sin,
      a * dx + c * dy + e,
      b * dx + d * dy + f,
    ];
  }, base);
}

/** The corners of a box, moved, given its sides. */
export function cornersIn(
  [a, b, c, d, e, f]: Matrix,
  box: { left: number; top: number; right: number; bottom: number },
): { x: number; y: number }[] {
  return [box.left, box.right].flatMap((x) =>
    [box.top, box.bottom].map((y) => ({ x: a * x + c * y + e, y: b * x + d * y + f })),
  );
}
