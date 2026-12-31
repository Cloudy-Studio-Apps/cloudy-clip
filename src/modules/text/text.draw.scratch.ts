/** Painting words as one picture first: to cast one shadow, or to be see-through without their outline showing. */
import type { PictureSize } from "@/modules/project";
import { cornersIn } from "./logic/matrix";
import { textConfig } from "./text.config";
import {
  castingWords,
  castShadow,
  clearShadow,
  fillWords,
  setFont,
  strokeWords,
} from "./text.draw.line";
import { putWords } from "./text.draw.put";
import type { CanvasBox, DrawnWords, LinePaint, Scratch } from "./text.draw.types";

const { band, overhang, scratchGrowth } = textConfig.animations;

/** A canvas to paint one thing at a time on, made when first asked for and never smaller than it was. */
export function createScratch(): Scratch {
  let ctx: CanvasRenderingContext2D | null | undefined;
  return (size, most) => {
    ctx ??= document.createElement("canvas").getContext("2d");
    if (!ctx) return undefined;
    const { canvas } = ctx;
    if (canvas.width < size.width || canvas.height < size.height) {
      const grown = (has: number, needs: number, limit: number) =>
        needs > has ? Math.max(needs, Math.min(limit, Math.ceil(has * scratchGrowth))) : has;
      canvas.width = grown(canvas.width, size.width, most.width);
      canvas.height = grown(canvas.height, size.height, most.height);
    } else {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, size.width, size.height);
    }
    return ctx;
  };
}

/**
 * The px some words can paint on, or undefined when there are none: on the canvas and `around` it, where
 * what isn't seen still casts a shadow that is.
 */
function boxOf(
  canvas: PictureSize,
  paint: LinePaint,
  line: readonly DrawnWords[],
  around = { x: 0, y: 0 },
): CanvasBox | undefined {
  const past = overhang * paint.size + (paint.outline?.width ?? 0) / 2;
  const half = (band * paint.size) / 2 + past;
  const corners = line.flatMap(({ matrix, x, y, width }) =>
    cornersIn(matrix, {
      left: x - past,
      right: x + width + past,
      top: y - half,
      bottom: y + half,
    }),
  );
  const xs = corners.map(({ x }) => x);
  const ys = corners.map(({ y }) => y);
  const left = Math.max(-around.x, Math.floor(Math.min(...xs)));
  const top = Math.max(-around.y, Math.floor(Math.min(...ys)));
  const width = Math.min(canvas.width + around.x, Math.ceil(Math.max(...xs))) - left;
  const height = Math.min(canvas.height + around.y, Math.ceil(Math.max(...ys))) - top;
  return width > 0 && height > 0 ? { left, top, width, height } : undefined;
}

/**
 * Casts the one shadow of a line in pieces, without the line: what casts it is painted on a scratch canvas,
 * and that picture is drawn off the canvas with its shadow sent back.
 */
export function shadowWords(
  ctx: CanvasRenderingContext2D,
  paint: LinePaint,
  line: readonly DrawnWords[],
  scratch: Scratch,
): void {
  const { shadow } = paint;
  if (!shadow) return;
  const { canvas } = ctx;
  const blur = shadow.blur * textConfig.defaults.blurReach;
  const around = {
    x: Math.ceil(Math.abs(shadow.x) + blur),
    y: Math.ceil(Math.abs(shadow.y) + blur),
  };
  const box = boxOf(canvas, paint, line, around);
  const most = { width: canvas.width + 2 * around.x, height: canvas.height + 2 * around.y };
  const layer = box && scratch(box, most);
  if (!layer) return;
  setFont(layer, paint);
  const cast = castingWords(paint);
  putWords(layer, line, (words) => cast(layer, paint, words, words.opacity), box);

  const { left, top, width, height } = box;
  const away = canvas.width + around.x;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  castShadow(ctx, shadow, away);
  ctx.drawImage(layer.canvas, 0, 0, width, height, left - away, top, width, height);
  clearShadow(ctx);
}

/** Paints words whole on a scratch canvas, px for px, and lands them at their opacity. */
export function blendWords(
  ctx: CanvasRenderingContext2D,
  paint: LinePaint,
  words: DrawnWords,
  scratch: Scratch,
): void {
  const box = boxOf(ctx.canvas, paint, [words]);
  const layer = box && scratch(box, ctx.canvas);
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
