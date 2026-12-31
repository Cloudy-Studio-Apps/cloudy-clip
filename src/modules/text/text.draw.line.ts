/** Painting words: their shadow, outline and fill, the same for a text at rest and for one in pieces. */
import { radians } from "@/core";
import { paintStyle, rgbaColor } from "@/modules/element";
import { textConfig } from "./text.config";
import type { CastShadow, LinePaint, PaintedWords } from "./text.draw.types";
import type { TextLayout, TextStyle } from "./text.types";

/** Readies a canvas to write in a text's font. */
export function setFont(
  ctx: CanvasRenderingContext2D,
  { font, native, letterSpacing }: Pick<LinePaint, "font" | "native" | "letterSpacing">,
): void {
  ctx.font = font;
  if (native) ctx.letterSpacing = `${letterSpacing}px`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
}

/** A style's shadow in canvas px, which no transform changes; `x` and `y` are the px of each axis per output px. */
function shadowOf(
  { shadow }: TextStyle,
  scale: { x: number; y: number; blur: number },
): CastShadow {
  const angle = radians(shadow.angle);
  return {
    color: rgbaColor(shadow),
    blur: shadow.blur * scale.blur,
    x: Math.cos(angle) * shadow.distance * scale.x,
    y: Math.sin(angle) * shadow.distance * scale.y,
  };
}

/** Readies a canvas to paint the words of a text, and tells how they are painted. */
export function linePaint(
  ctx: CanvasRenderingContext2D,
  layout: TextLayout,
  style: TextStyle,
  scale: { x: number; y: number; blur: number },
): LinePaint {
  const { letterSpacing, outline, shadow, fill, size } = style;
  const written = { font: layout.font, native: "letterSpacing" in ctx, letterSpacing };
  setFont(ctx, written);
  return {
    ...written,
    size,
    ...(shadow.enabled && { shadow: shadowOf(style, scale) }),
    ...(outline.enabled && outline.width > 0 && { outline }),
    fill: {
      style: paintStyle(ctx, fill.paint, layout.box.width, layout.box.height),
      opacity: fill.opacity,
    },
  };
}

/** Casts a shadow from all that is painted until `clearShadow`, `away` px to the right of its place. */
export function castShadow(ctx: CanvasRenderingContext2D, shadow: CastShadow, away = 0): void {
  ctx.shadowColor = shadow.color;
  ctx.shadowBlur = shadow.blur;
  ctx.shadowOffsetX = shadow.x + away;
  ctx.shadowOffsetY = shadow.y;
}

export function clearShadow(ctx: CanvasRenderingContext2D): void {
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
}

const { arabicMark } = textConfig.animations.rightToLeft;
const HAS_NUMBER = /\p{Nd}/u;

/** Writes words with `write`; letter by letter when the canvas has no letter spacing. */
function writeWords(
  ctx: CanvasRenderingContext2D,
  { native, letterSpacing }: LinePaint,
  { text, x, y, fromRight, afterArabic }: PaintedWords,
  write: "strokeText" | "fillText",
): void {
  const direction = fromRight ? ctx.direction : undefined;
  if (direction) ctx.direction = "rtl";
  if (native) {
    ctx[write](afterArabic && HAS_NUMBER.test(text) ? arabicMark + text : text, x, y);
  } else {
    let at = x;
    for (const letter of text) {
      ctx[write](letter, at, y);
      at += ctx.measureText(letter).width + letterSpacing;
    }
  }
  if (direction) ctx.direction = direction;
}

/** Paints the outline of words, when their text has one. */
export function strokeWords(
  ctx: CanvasRenderingContext2D,
  paint: LinePaint,
  words: PaintedWords,
  opacity = 1,
): void {
  if (!paint.outline) return;
  ctx.globalAlpha = opacity;
  ctx.lineWidth = paint.outline.width;
  ctx.strokeStyle = paint.outline.color;
  writeWords(ctx, paint, words, "strokeText");
}

/** Paints the fill of words. */
export function fillWords(
  ctx: CanvasRenderingContext2D,
  paint: LinePaint,
  words: PaintedWords,
  opacity = 1,
): void {
  ctx.globalAlpha = paint.fill.opacity * opacity;
  ctx.fillStyle = paint.fill.style;
  writeWords(ctx, paint, words, "fillText");
}

/** What a shadow falls from: the outline, which is the outermost, else the fill. */
export const castingWords = ({ outline }: LinePaint) => (outline ? strokeWords : fillWords);

/** Paints a line at rest: its fill casts the shadow. An outline's is cast before, by `shadowWords`. */
export function paintLine(
  ctx: CanvasRenderingContext2D,
  paint: LinePaint,
  line: PaintedWords,
): void {
  if (paint.outline) strokeWords(ctx, paint, line);
  else if (paint.shadow) castShadow(ctx, paint.shadow);
  fillWords(ctx, paint, line);
  clearShadow(ctx);
}
