import { radians } from "@/core";
import type { ClipMixer } from "@/modules/preview";
import type { ClipPlacement, ProjectFormat } from "@/modules/project";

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
