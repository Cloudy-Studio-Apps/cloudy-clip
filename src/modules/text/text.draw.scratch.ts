/** Painting see-through words with an outline as one picture, so the outline doesn't show through their fill. */
import { cornersIn } from "./logic/matrix";
import { textConfig } from "./text.config";
import { fillWords, setFont, strokeWords } from "./text.draw.line";
import type { DrawnWords, LinePaint, Scratch } from "./text.draw.types";

/** A canvas to paint one thing at a time on, made when first asked for and never smaller than it was. */
export function createScratch(): Scratch {
  let ctx: CanvasRenderingContext2D | null | undefined;
  return (width, height) => {
    ctx ??= document.createElement("canvas").getContext("2d");
    if (!ctx) return undefined;
    const { canvas } = ctx;
    if (canvas.width < width || canvas.height < height) {
      canvas.width = Math.max(canvas.width, width);
      canvas.height = Math.max(canvas.height, height);
    } else {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, width, height);
    }
    return ctx;
  };
}

/** The px of the canvas the words can paint on, or undefined when they are off it. */
function boxOf(canvas: HTMLCanvasElement, paint: LinePaint, words: DrawnWords) {
  const { band, overhang } = textConfig.animations;
  const around = overhang * paint.size + (paint.outline?.width ?? 0) / 2;
  const half = (band * paint.size) / 2 + around;
  const corners = cornersIn(words.matrix, {
    left: words.x - around,
    right: words.x + words.width + around,
    top: words.y - half,
    bottom: words.y + half,
  });
  const xs = corners.map(({ x }) => x);
  const ys = corners.map(({ y }) => y);
  const left = Math.max(0, Math.floor(Math.min(...xs)));
  const top = Math.max(0, Math.floor(Math.min(...ys)));
  const width = Math.min(canvas.width, Math.ceil(Math.max(...xs))) - left;
  const height = Math.min(canvas.height, Math.ceil(Math.max(...ys))) - top;
  return width > 0 && height > 0 ? { left, top, width, height } : undefined;
}

/** Paints words whole on a scratch canvas, px for px, and lands them at their opacity. */
export function blendWords(
  ctx: CanvasRenderingContext2D,
  paint: LinePaint,
  words: DrawnWords,
  scratch: Scratch,
): void {
  const box = boxOf(ctx.canvas, paint, words);
  const layer = box && scratch(box.width, box.height);
  if (!layer) return;
  const { left, top, width, height } = box;
  const [a, b, c, d, e, f] = words.matrix;
  layer.setTransform(a, b, c, d, e - left, f - top);
  setFont(layer, paint);
  strokeWords(layer, paint, words);
  fillWords(layer, paint, words);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = words.opacity;
  ctx.drawImage(layer.canvas, 0, 0, width, height, left, top, width, height);
}
