import { IDENTITY_TRANSFORM, clipPlacement, type ProjectFormat } from "@/modules/project";
import { frameMapping, invertible, toMask } from "@/modules/mask";
import type { VisibleLayer } from "@/modules/transform";

/**
 * A point of the output (px from the top-left) as 0..1 of the clip's source picture, or null when
 * the clip's transform can't be inverted (mask space is contain-fitted). Off the picture gives values outside 0..1.
 */
export function toSourcePoint(
  format: ProjectFormat,
  layer: Pick<VisibleLayer, "source" | "transform">,
  px: { x: number; y: number },
): { x: number; y: number } | null {
  const m = frameMapping(format, layer.source, layer.transform);
  if (!invertible(m)) return null;
  const p = toMask(m, { x: px.x - format.width / 2, y: px.y - format.height / 2 });
  const fitted = clipPlacement(format, layer.source, IDENTITY_TRANSFORM);
  return { x: p.x / fitted.width + 0.5, y: p.y / fitted.height + 0.5 };
}
