import { radians } from "@/core";
import type { ClipMixer } from "@/modules/preview";
import {
  through,
  turned,
  type ClipPlacement,
  type ClipSpace,
  type ProjectFormat,
  type SpacePlace,
} from "@/modules/project";
import { motionConfig } from "../motion.config";

const { strips } = motionConfig.tile;

/** Draws a clip's picture where `clipPlacement` puts it, this opaque. */
export function drawPlaced(
  ctx: CanvasRenderingContext2D,
  image: HTMLCanvasElement,
  { cx, cy, width, height, rotation, flipX, flipY }: ClipPlacement,
  opacity: number,
): void {
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.translate(cx, cy);
  ctx.rotate(radians(rotation));
  ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
  ctx.drawImage(image, -width / 2, -height / 2, width, height);
  ctx.restore();
}

/**
 * The same for a card in space, in strips across the side that turns more, each bent to where `toScreen` puts
 * three of its corners; its back shows mirrored.
 */
// shortcut: a strip is only sheared, so its fourth corner is a fraction of a px off; fine at a tile's size.
export function drawCard(
  ctx: CanvasRenderingContext2D,
  image: HTMLCanvasElement,
  { cx, cy, width, height, rotation, flipX, flipY }: ClipPlacement,
  opacity: number,
  { toScreen }: SpacePlace,
  { turn, tilt }: ClipSpace,
): void {
  /** Where a point of the picture, as shares of it, lands. */
  const lands = (u: number, v: number) => {
    const { x, y } = turned(
      (u - 0.5) * (flipX ? -width : width),
      (v - 0.5) * (flipY ? -height : height),
      rotation,
    );
    return through(toScreen, { x: cx + x, y: cy + y });
  };
  // On a picture that lies on its side, its rows go across the frame.
  const sideways = Math.abs(Math.sin(radians(rotation))) > Math.SQRT1_2;
  const rows = Math.abs(tilt) > Math.abs(turn) !== sideways;
  const [du, dv] = rows ? [1, 1 / strips] : [1 / strips, 1];
  const [sw, sh] = [du * image.width, dv * image.height];
  ctx.save();
  ctx.globalAlpha = opacity;
  for (let i = 0; i < strips; i++) {
    const [u, v] = rows ? [0, i * dv] : [i * du, 0];
    const [a, b, c] = [lands(u, v), lands(u + du, v), lands(u, v + dv)];
    // Behind the viewer.
    if (!a || !b || !c) continue;
    ctx.save();
    ctx.transform((b.x - a.x) / sw, (b.y - a.y) / sw, (c.x - a.x) / sh, (c.y - a.y) / sh, a.x, a.y);
    ctx.drawImage(image, u * image.width, v * image.height, sw, sh, 0, 0, sw, sh);
    ctx.restore();
  }
  ctx.restore();
}

/**
 * The same, redrawn as the preview does it, on a canvas that stands for the whole frame: what a mix measures in
 * the frame's px is as small as the canvas is. `scale` is its size by the one it rests at.
 */
export function drawMixed(
  ctx: CanvasRenderingContext2D,
  mixer: ClipMixer,
  steps: ReturnType<ClipMixer["steps"]>,
  format: ProjectFormat,
  image: HTMLCanvasElement,
  place: ClipPlacement,
  scale: number,
  opacity: number,
): void {
  const k = ctx.canvas.width / format.width;
  const inFrame = {
    ...place,
    cx: place.cx / k,
    cy: place.cy / k,
    width: place.width / k,
    height: place.height / k,
  };
  const box = mixer.open("", steps, inFrame, k, k, scale);
  box.ctx.setTransform(1, 0, 0, 1, -box.left, -box.top);
  drawPlaced(box.ctx, image, place, 1);
  const mixed = mixer.run("", box, format);
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.drawImage(mixed.ctx.canvas, mixed.left, mixed.top);
  ctx.restore();
}
