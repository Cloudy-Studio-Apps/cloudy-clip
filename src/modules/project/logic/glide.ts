import type { EasePart } from "../project.types";

/**
 * Speeding up over `up`, an even stretch, slowing down over `down`, as the parts of a `curve`. Both are
 * shares of the way, together under 1; one of 0 leaves its part out, so that end is at full speed.
 */
export function glideParts(up: number, down: number): EasePart[] {
  const speed = 1 / (1 - up / 2 - down / 2);
  const rise = (speed * up) / 2;
  const fall = (speed * down) / 2;
  const even = { x: 1 - down, y: 1 - fall };
  const width = even.x - up;
  const height = even.y - rise;
  const parts: EasePart[] = [
    {
      x1: up + width / 3,
      y1: rise + height / 3,
      x2: even.x - width / 3,
      y2: even.y - height / 3,
      ...even,
    },
  ];
  // A parabola is a cubic with its handles at thirds of its width.
  if (up > 0) {
    parts.unshift({ x1: up / 3, y1: 0, x2: (2 * up) / 3, y2: rise / 3, x: up, y: rise });
  }
  if (down > 0) {
    parts.push({ x1: even.x + down / 3, y1: 1 - fall / 3, x2: 1 - down / 3, y2: 1, x: 1, y: 1 });
  }
  return parts;
}
