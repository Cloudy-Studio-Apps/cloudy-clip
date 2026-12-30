/** The blocks over an area, in px, that Dissolve shows one by one. */
import type { MixEnv } from "@/modules/junction";
import { transitionConfig } from "../transition.config";
import type { BlockGrid } from "../transition.types";

const { most, least } = transitionConfig.blocks;

/**
 * Blocks of about `block` output px over a canvas; they grow so that there are at most `most`. Worked out in
 * output px, so a small preview has the blocks an export has. Over a clip alone they are laid out for its size at a
 * scale of 1, from its middle, and grow with it: while it grows, each stays where it is on the clip.
 */
export function blockGrid(
  width: number,
  height: number,
  block: number,
  { kx, ky, clip }: Pick<MixEnv, "kx" | "ky" | "clip">,
): BlockGrid {
  const scale = clip ? Math.max(clip.scale, Number.EPSILON) : 1;
  const [ux, uy] = [kx * scale, ky * scale];
  const area = ((clip?.width ?? width) / ux) * ((clip?.height ?? height) / uy);
  const size = Math.max(1, Math.round(block), Math.ceil(Math.sqrt(area / most)));
  const { box } = clip ?? {};
  const [x, y] = box ? [box.x + box.width / 2, box.y + box.height / 2] : [0, 0];
  // A clip shrunk to almost nothing still has a canvas of a px or two to cover.
  const [w, h] = [Math.max(least, size * ux), Math.max(least, size * uy)];
  const [col, row] = [Math.floor(-x / w), Math.floor(-y / h)];
  return {
    x: x + col * w,
    y: y + row * h,
    width: w,
    height: h,
    col,
    row,
    cols: Math.ceil((width - x) / w) - col,
    rows: Math.ceil((height - y) / h) - row,
  };
}
