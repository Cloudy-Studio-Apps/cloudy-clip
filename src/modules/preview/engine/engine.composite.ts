import type { ClipComposite } from "@/modules/project";
import { canvasBlend } from "../logic/blend";

/**
 * Lands a finished picture on `target` with its blend mode and opacity, as one image, so a picture painted
 * in several passes (text) fades and blends as a whole. It fills the frame, or `at` a place of its own, in
 * px of `target` for each of its px (`scale`).
 */
export function landLayer(
  target: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  { mode, opacity }: ClipComposite,
  at = { x: 0, y: 0, scale: 1 },
): void {
  target.save();
  target.setTransform(1, 0, 0, 1, 0, 0);
  target.globalAlpha = opacity;
  target.globalCompositeOperation = canvasBlend(mode);
  target.drawImage(source, at.x, at.y, source.width * at.scale, source.height * at.scale);
  target.restore();
}

/**
 * Keeps (`destination-in`) or cuts away (`destination-out`) a layer where `alpha` is opaque. `alpha` covers
 * the layer from its corner, or from `at`, in px of the layer for each of its px (`scale`).
 */
export function cutLayer(
  layer: CanvasRenderingContext2D,
  alpha: HTMLCanvasElement,
  op: "destination-in" | "destination-out",
  at = { x: 0, y: 0, scale: 1 },
): void {
  layer.save();
  layer.setTransform(1, 0, 0, 1, 0, 0);
  layer.globalAlpha = 1;
  layer.globalCompositeOperation = op;
  layer.drawImage(alpha, at.x, at.y, alpha.width * at.scale, alpha.height * at.scale);
  layer.restore();
}
