/** Draws text clips: as they rest, or in pieces while something plays on them. */
import { radians } from "@/core";
import type { DrawEnv, TextMeasure } from "@/modules/element";
import { cursorAt } from "./logic/animations.cursor";
import { AT_REST, posesAt } from "./logic/animations.pose";
import { playable } from "./logic/animations.schema";
import { animationSpans } from "./logic/animations.time";
import { createKept } from "./logic/kept";
import { textLayout } from "./logic/layout";
import { planOf } from "./logic/pieces.plan";
import { textOverflow } from "./logic/reach";
import type { TextAnimation, TextDrawer } from "./text.animation.types";
import { textConfig } from "./text.config";
import { linePaint, paintLine } from "./text.draw.line";
import { drawPieces } from "./text.draw.pieces";
import { createScratch } from "./text.draw.scratch";
import { shadowWords } from "./text.draw.shadow";
import type { LinePaint, PieceFrame, PiecePlan, Scratches } from "./text.draw.types";
import type { TextLayout, TextStyle } from "./text.types";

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

/** Paints the box behind the words. */
function paintBox(
  ctx: CanvasRenderingContext2D,
  { box }: TextLayout,
  { background }: TextStyle,
  opacity: number,
): void {
  if (!background.enabled) return;
  ctx.globalAlpha = background.opacity * opacity;
  ctx.fillStyle = background.color;
  ctx.beginPath();
  ctx.roundRect(-box.width / 2, -box.height / 2, box.width, box.height, background.radius);
  ctx.fill();
}

/** Draws the lines at rest. An outline's shadow is cast from a picture: WebKitGTK casts none from `strokeText`. */
function drawAtRest(
  ctx: CanvasRenderingContext2D,
  paint: LinePaint,
  { lines }: TextLayout,
  scratches: Scratches,
): void {
  const base = ctx.getTransform();
  const { a, b, c, d, e, f } = base;
  for (const line of lines) {
    if (line.text === "") continue;
    if (paint.outline && paint.shadow) {
      const words = { ...line, matrix: [a, b, c, d, e, f] as const, opacity: 1, bands: [] };
      shadowWords(ctx, paint, [words], scratches);
      ctx.setTransform(base);
    }
    paintLine(ctx, paint, line);
  }
}

/**
 * All a text's pieces are made from. The laid-out lines are part of it: they are measured on every frame, as
 * its size is, since a font can bring more of its letters at any time and only their widths tell.
 */
const planKey = (
  layout: TextLayout,
  { size, letterSpacing, align }: TextStyle,
  list: readonly TextAnimation[],
) =>
  JSON.stringify([
    layout,
    [size, letterSpacing, align],
    list.map(({ id, by, order, pivot }) => [id, by, order, pivot]),
  ]);

/** Makes the drawer of one kernel. What it keeps, and the canvas it blends on, live as long as it does. */
export function createTextDrawer(): TextDrawer {
  const { kept } = textConfig.animations;
  const plans = createKept<PiecePlan>(kept);
  const overflows = createKept<number>(kept);
  const scratches = { picture: createScratch(), shadow: createScratch() };

  const planFor = (
    layout: TextLayout,
    style: TextStyle,
    list: readonly TextAnimation[],
    measure: TextMeasure,
  ) => plans(planKey(layout, style, list), () => planOf(layout, style, list, measure));

  /** The text in pieces at the moment of `env`; undefined when it is drawn as it rests. */
  function frameOf(
    layout: TextLayout,
    style: TextStyle,
    list: readonly TextAnimation[],
    { time, duration, still, measure }: DrawEnv,
  ): PieceFrame | undefined {
    if (still || list.length === 0) return undefined;
    const plan = planFor(layout, style, list, measure);
    if (plan.pieces.length === 0) return undefined;
    const spans = animationSpans(list, duration);
    const poses = posesAt(plan, list, spans, time);
    const cursor = cursorAt(plan, list, spans, time);
    const rests = plan.joins && !cursor && plan.pieces.every((p) => poses.get(p) === AT_REST);
    return rests ? undefined : { plan, poses, ...(cursor && { cursor }) };
  }

  return {
    /**
     * Draws a text clip from its layout: background, then each line with shadow, outline and fill.
     * The box sits where `env.placement` says (from `textLayout` and `clipPlacement(…, "none")`, the
     * same as the canvas tools hit-test). A font that is not loaded yet is drawn as Inter, at the
     * clip's scale. Stretch scales each axis on its own, and a flip mirrors it.
     */
    draw(ctx, props, env) {
      const { placement: place, kx, ky } = env;
      const used = drawnStyle(props, env.ensureFont);
      const layout = textLayout(props.text, used, env.measure);
      // The clip's own scale on each axis: the placed size over the natural size of the requested font.
      const natural = textLayout(props.text, props, env.measure).box;
      const sx = place.width / natural.width;
      const sy = place.height / natural.height;
      if (!(sx > 0 && sy > 0)) return;
      const frame = frameOf(layout, used, playable(props.animations), env);

      ctx.save();
      ctx.setTransform(kx, 0, 0, ky, 0, 0);
      ctx.translate(place.cx, place.cy);
      ctx.rotate(radians(place.rotation));
      ctx.scale(place.flipX ? -sx : sx, place.flipY ? -sy : sy);

      // As opaque as the most arrived piece, so it comes and goes with the words.
      const shown = frame ? Math.max(...Array.from(frame.poses.values(), (p) => p.arrived)) : 1;
      paintBox(ctx, layout, used, shown);
      // A stretched shadow blurs by the smaller axis, so a squashed text doesn't smear.
      const scale = { x: kx * sx, y: ky * sy, blur: kx * Math.min(sx, sy) };
      const paint = linePaint(ctx, layout, used, scale);
      if (frame) drawPieces(ctx, paint, frame, scratches);
      else drawAtRest(ctx, paint, layout, scratches);
      ctx.restore();
    },

    overflow(props, { measure }) {
      const list = playable(props.animations);
      if (list.length === 0) return textOverflow(props);
      const layout = textLayout(props.text, props, measure);
      const { shadow, outline, background } = props;
      const key = JSON.stringify([planKey(layout, props, list), shadow, outline, background, list]);
      return overflows(key, () =>
        textOverflow(props, { plan: planFor(layout, props, list, measure), list }),
      );
    },
  };
}
