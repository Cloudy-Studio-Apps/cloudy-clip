/** Puts the painted pictures of clips in space on the screen, as the cards they are. */
import type { ProjectFormat, SpacePlace } from "@/modules/project";
import { cardPass } from "../gpu/gpu.card";
import { gpuFailure, GpuUnavailable } from "../gpu/gpu.errors";
import { cardBounds } from "../logic/card";
import type { CardPainterOptions, ClipSurface, LandedPicture } from "./engine.types";

/** A picture painted on a surface of its own, as it lands without being turned. */
export const landedFlat = ({ ctx, left, top, shrink }: ClipSurface): LandedPicture => ({
  canvas: ctx.canvas,
  at: { x: left / shrink, y: top / shrink, scale: 1 / shrink },
});

/**
 * Warps surfaces on the engine's GPU runner. Without it, a capture or an export (`strict`) throws
 * `GpuUnavailable`, and the live preview gets the picture flat, calling `onFailure`.
 */
export class CardPainter {
  constructor(private readonly options: CardPainterOptions) {}

  /**
   * The surface as it lands on the screen; null when nothing of it shows. `kx` and `ky` are the target's px per
   * output px. The canvas may be the runner's: draw it before the next run.
   */
  run(
    painted: ClipSurface,
    place: SpacePlace,
    format: ProjectFormat,
    kx: number,
    ky: number,
  ): LandedPicture | null {
    const { toFlat } = place;
    if (!toFlat) return null;
    const surface = {
      x: painted.left / painted.kx,
      y: painted.top / painted.ky,
      width: painted.width / painted.kx,
      height: painted.height / painted.ky,
    };
    const bounds = cardBounds(place, surface, format, kx, ky);
    if (!bounds) return null;
    const { gpu, strict, onFailure } = this.options;
    try {
      if (!gpu) throw new GpuUnavailable();
      const pass = cardPass({ toFlat, surface, bounds, kx, ky });
      const canvas = gpu.run(painted.ctx.canvas, bounds, [pass], { premultiplied: true });
      return { canvas, at: { x: bounds.x, y: bounds.y, scale: 1 } };
    } catch (error) {
      if (strict) throw gpuFailure("3D", error);
      onFailure(error);
      return landedFlat(painted);
    }
  }
}
