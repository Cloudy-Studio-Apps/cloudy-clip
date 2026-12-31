/** What tells one painted picture of a clip in space from another, so an unchanged one is painted once. */
import type { ProjectFormat } from "@/modules/project";
import type { StillPicture, SurfaceBox } from "../engine/engine.types";
import { previewConfig } from "../preview.config";

/**
 * Everything the px of a surface come from: two equal versions are the same picture.
 * - `id`: what is drawn (a decoded image, or a kind of element and its own values, without its shared groups).
 * - The frame's format, which an element may measure itself by.
 * - The surface: its size, and its px per output px (the canvas, the density and the cap together).
 * - The picture on it: where, how large, how turned and how mirrored.
 *
 * Where the surface is in the frame, and the clip's turn, tilt, depth, blend and opacity, aren't in it: they change
 * how it lands.
 * What a version can't tell (filters, masks, mixes, video) is never kept (`ClipPainter`, `StillPictures`).
 */
export function stillVersion(
  { id, place }: Pick<StillPicture, "id" | "place">,
  { kx, ky, left, top, width, height }: SurfaceBox,
  format: ProjectFormat,
): string {
  // Rounded: moving a clip by whole px leaves noise in the last digits.
  const at = (center: number, k: number, corner: number) =>
    (center * k - corner).toFixed(previewConfig.card.decimals);
  return JSON.stringify([
    id,
    [format.width, format.height],
    [width, height, kx, ky],
    [at(place.cx, kx, left), at(place.cy, ky, top)],
    [place.width, place.height, place.rotation, place.flipX, place.flipY],
  ]);
}
