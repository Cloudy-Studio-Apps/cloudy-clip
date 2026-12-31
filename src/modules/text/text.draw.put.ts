import type { CanvasBox, DrawnWords, Matrix } from "./text.draw.types";

/**
 * Paints each of some words where it moved to, cut to its bands, with `put`. `corner` is where the canvas
 * starts on the one the words are placed on, for a part of it painted apart.
 */
export function putWords(
  ctx: CanvasRenderingContext2D,
  line: readonly DrawnWords[],
  put: (words: DrawnWords) => void,
  corner: Pick<CanvasBox, "left" | "top"> = { left: 0, top: 0 },
): void {
  const { left, top } = corner;
  const at = ([a, b, c, d, e, f]: Matrix) => ctx.setTransform(a, b, c, d, e - left, f - top);
  for (const words of line) {
    const cut = words.bands.length > 0;
    if (cut) ctx.save();
    for (const band of words.bands) {
      at(band.matrix);
      ctx.beginPath();
      ctx.rect(-band.wide, band.top, 2 * band.wide, band.bottom - band.top);
      ctx.clip();
    }
    at(words.matrix);
    put(words);
    if (cut) ctx.restore();
  }
}
