import type { ClipPlacement } from "@/modules/project";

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
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
  ctx.drawImage(image, -width / 2, -height / 2, width, height);
  ctx.restore();
}
