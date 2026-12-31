/** The shadow of a line whose words are painted apart: cast from a picture of them, before any of them is painted. */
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
import { boxOf } from "./text.draw.scratch";
import type {
  CanvasBox,
  Casting,
  CastShadow,
  Corner,
  DrawnWords,
  LinePaint,
  Scratches,
} from "./text.draw.types";

/** How far past the words a shadow is seen, or past the canvas words still cast one on it. */
const reachOf = ({ x, y, blur }: CastShadow) => {
  const soft = blur * textConfig.defaults.blurReach;
  return { x: Math.ceil(Math.abs(x) + soft), y: Math.ceil(Math.abs(y) + soft) };
};

/** Casts one shadow of some words: their picture is drawn off the canvas and its shadow sent back. */
function castWords(
  ctx: CanvasRenderingContext2D,
  { paint, shadow, canvas, scratches }: Casting,
  words: readonly DrawnWords[],
  corner: Corner = { left: 0, top: 0 },
): void {
  const around = reachOf(shadow);
  const box = boxOf(canvas, paint, words, around);
  const most = { width: canvas.width + 2 * around.x, height: canvas.height + 2 * around.y };
  const layer = box && scratches.picture(box, most);
  if (!layer) return;
  setFont(layer, paint);
  const cast = castingWords(paint);
  putWords(layer, words, (one) => cast(layer, paint, one, one.opacity), box);

  const { width, height } = box;
  const left = box.left - corner.left;
  const top = box.top - corner.top;
  const away = canvas.width + around.x;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  castShadow(ctx, shadow, away);
  ctx.drawImage(layer.canvas, 0, 0, width, height, left - away, top, width, height);
  clearShadow(ctx);
}

/** The part of the canvas a shadow of some words can fall on. */
function landingOf(
  { paint, shadow, canvas }: Casting,
  words: readonly DrawnWords[],
): CanvasBox | undefined {
  const around = reachOf(shadow);
  const box = boxOf(canvas, paint, words, around);
  if (!box) return undefined;
  const left = Math.max(0, box.left - around.x);
  const top = Math.max(0, box.top - around.y);
  const width = Math.min(canvas.width, box.left + box.width + around.x) - left;
  const height = Math.min(canvas.height, box.top + box.height + around.y) - top;
  return width > 0 && height > 0 ? { left, top, width, height } : undefined;
}

/**
 * Casts the shadow of words that are all as see-through as each other, without what falls under themselves:
 * it would show through and make them grey. A see-through fill keeps the shadow it shows at rest.
 */
function castFading(
  ctx: CanvasRenderingContext2D,
  casting: Casting,
  words: readonly DrawnWords[],
  opacity: number,
): void {
  const { paint, canvas, scratches } = casting;
  const box = landingOf(casting, words);
  const layer = box && scratches.shadow(box, canvas);
  if (!layer) return;
  castWords(layer, casting, words, box);
  setFont(layer, paint);
  layer.globalCompositeOperation = "destination-out";
  // What is left under a fill of opacity f, painted over at f × opacity, is what shows through it at rest.
  const taken = (1 - opacity) / (1 - opacity * paint.fill.opacity);
  putWords(
    layer,
    words,
    (one) => {
      strokeWords(layer, paint, one);
      fillWords(layer, paint, one, taken);
    },
    box,
  );
  layer.globalCompositeOperation = "source-over";
  const { left, top, width, height } = box;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.drawImage(layer.canvas, 0, 0, width, height, left, top, width, height);
}

/** Casts the shadow of a line, without the line: one of its solid words, and one of those at each opacity. */
export function shadowWords(
  ctx: CanvasRenderingContext2D,
  paint: LinePaint,
  line: readonly DrawnWords[],
  scratches: Scratches,
): void {
  const { shadow } = paint;
  if (!shadow) return;
  const casting = { paint, shadow, canvas: ctx.canvas, scratches };
  for (const opacity of new Set(line.map((words) => words.opacity))) {
    const words = line.filter((one) => one.opacity === opacity);
    if (opacity < 1) castFading(ctx, casting, words, opacity);
    else castWords(ctx, casting, words);
  }
}
