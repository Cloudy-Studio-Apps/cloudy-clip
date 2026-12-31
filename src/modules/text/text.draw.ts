import { radians } from "@/core";
import { paintStyle, rgbaColor, type DrawEnv } from "@/modules/element";
import { textLayout } from "./logic/layout";
import { textConfig } from "./text.config";
import type { TextProps, TextStyle } from "./text.types";

/** The style to draw with: the font is swapped for Inter until its face is ready. */
function drawnStyle(style: TextStyle, ensureFont: DrawEnv["ensureFont"]): TextStyle {
  const isReady = (font: TextStyle["font"]) =>
    ensureFont({
      family: font.family,
      source: font.source,
      weight: style.weight,
      style: style.italic ? "italic" : "normal",
    });
  if (isReady(style.font)) return style;
  const font = { ...textConfig.defaults.font };
  // Asked for too, so a capture or an export waits for Inter when it is what gets drawn.
  isReady(font);
  return { ...style, font };
}

/** Draws one line with the current fill/stroke; letter by letter when the canvas has no letter spacing. */
function paintLine(
  ctx: CanvasRenderingContext2D,
  native: boolean,
  stroke: boolean,
  text: string,
  x: number,
  y: number,
  letterSpacing: number,
): void {
  if (native) {
    if (stroke) ctx.strokeText(text, x, y);
    else ctx.fillText(text, x, y);
    return;
  }
  let at = x;
  for (const letter of text) {
    if (stroke) ctx.strokeText(letter, at, y);
    else ctx.fillText(letter, at, y);
    at += ctx.measureText(letter).width + letterSpacing;
  }
}

/**
 * Draws a text clip from its layout: background, then each line with shadow, outline and fill.
 * The box sits where `env.placement` says (from `textLayout` and `clipPlacement(…, "none")`, the
 * same as the canvas tools hit-test). A font that is not loaded yet is drawn as Inter, at the
 * clip's scale. Stretch scales each axis on its own, and a flip mirrors it.
 */
export function drawText(ctx: CanvasRenderingContext2D, props: TextProps, env: DrawEnv): void {
  const { placement: place, kx, ky } = env;
  const used = drawnStyle(props, env.ensureFont);
  const layout = textLayout(props.text, used, env.measure);
  // The clip's own scale on each axis: the placed size over the natural size of the requested font.
  const natural = textLayout(props.text, props, env.measure).box;
  const sx = place.width / natural.width;
  const sy = place.height / natural.height;
  if (!(sx > 0 && sy > 0)) return;

  ctx.save();
  ctx.setTransform(kx, 0, 0, ky, 0, 0);
  ctx.translate(place.cx, place.cy);
  ctx.rotate(radians(place.rotation));
  ctx.scale(place.flipX ? -sx : sx, place.flipY ? -sy : sy);

  const native = "letterSpacing" in ctx;
  const { background, outline, shadow, fill } = used;
  if (background.enabled) {
    ctx.globalAlpha = background.opacity;
    ctx.fillStyle = background.color;
    ctx.beginPath();
    ctx.roundRect(
      -layout.box.width / 2,
      -layout.box.height / 2,
      layout.box.width,
      layout.box.height,
      background.radius,
    );
    ctx.fill();
  }

  ctx.font = layout.font;
  if (native) ctx.letterSpacing = `${used.letterSpacing}px`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  // Shadow sizes are in canvas pixels, not affected by the transform.
  const angle = radians(shadow.angle);
  const shadowPass = () => {
    ctx.shadowColor = rgbaColor(shadow);
    // A stretched shadow blurs by the smaller axis, so a squashed text doesn't smear.
    ctx.shadowBlur = shadow.blur * kx * Math.min(sx, sy);
    ctx.shadowOffsetX = Math.cos(angle) * shadow.distance * kx * sx;
    ctx.shadowOffsetY = Math.sin(angle) * shadow.distance * ky * sy;
  };
  const noShadow = () => {
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
  };
  const fillStyle = paintStyle(ctx, fill.paint, layout.box.width, layout.box.height);
  for (const line of layout.lines) {
    if (line.text === "") continue;
    let shadowed = !shadow.enabled;
    if (outline.enabled && outline.width > 0) {
      if (!shadowed) shadowPass();
      shadowed = true;
      ctx.globalAlpha = 1;
      ctx.lineWidth = outline.width;
      ctx.strokeStyle = outline.color;
      paintLine(ctx, native, true, line.text, line.x, line.y, used.letterSpacing);
      noShadow();
    }
    if (!shadowed) shadowPass();
    ctx.globalAlpha = fill.opacity;
    ctx.fillStyle = fillStyle;
    paintLine(ctx, native, false, line.text, line.x, line.y, used.letterSpacing);
    noShadow();
  }
  ctx.restore();
}
