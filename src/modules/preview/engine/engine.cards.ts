/** Puts the painted pictures of clips in space on the screen, as the cards they are. */
import type { ProjectFormat, SpacePlace } from "@/modules/project";
import { cardPass } from "../gpu/gpu.card";
import { gpuFailure, GpuUnavailable } from "../gpu/gpu.errors";
import type { KeptPicture } from "../gpu/gpu.types";
import { cardBounds } from "../logic/card";
import type { CardPainterOptions, CardPicture, ClipSurface, LandedPicture } from "./engine.types";

/** A picture painted on a surface of its own, as it lands without being turned. */
export const landedFlat = ({ ctx, left, top, shrink }: ClipSurface): LandedPicture => ({
  canvas: ctx.canvas,
  at: { x: left / shrink, y: top / shrink, scale: 1 / shrink },
});

/** What a run uploads: the painted picture, or one it may hold already, painted only when it doesn't. */
function sourceOf(
  { box, still }: CardPicture,
  paint: CardPicture["paint"],
): TexImageSource | KeptPicture {
  if (!still) return paint().ctx.canvas;
  const { key, version, final } = still;
  const picture = () => ({ source: paint().ctx.canvas, final: final() });
  return { key, version, width: box.width, height: box.height, picture };
}

/**
 * Warps surfaces on the engine's GPU runner. When it fails, a capture or an export (`strict`) throws
 * `GpuUnavailable`, and the live preview gets the picture flat. A failure that may pass (a lost context is made
 * again) is tried once more on the next frame; one that stays, or no GPU at all, goes to `onFailure`, both once
 * the frame is drawn, so all of it is drawn the same way.
 */
export class CardPainter {
  /** What failed in the frame being drawn. */
  private failure: { error: unknown } | null = null;
  /** Whether a card failed in the frame before. */
  private failedBefore = false;

  constructor(private readonly options: CardPainterOptions) {}

  /**
   * The picture as it lands on the screen; null when nothing of it shows. `kx` and `ky` are the target's px per
   * output px. The canvas may be the runner's: draw it before the next run.
   */
  run(
    picture: CardPicture,
    place: SpacePlace,
    format: ProjectFormat,
    kx: number,
    ky: number,
  ): LandedPicture | null {
    const { toFlat } = place;
    if (!toFlat) return null;
    const { box } = picture;
    const surface = {
      x: box.left / box.kx,
      y: box.top / box.ky,
      width: box.width / box.kx,
      height: box.height / box.ky,
    };
    const bounds = cardBounds(place, surface, format, kx, ky);
    if (!bounds) return null;
    const { gpu, strict } = this.options;
    let unpainted: { error: unknown } | undefined;
    const paint = () => {
      try {
        return picture.paint();
      } catch (error) {
        unpainted = { error };
        throw error;
      }
    };
    try {
      if (!gpu) throw new GpuUnavailable();
      const pass = cardPass({ toFlat, surface, bounds, kx, ky });
      const canvas = gpu.run(sourceOf(picture, paint), bounds, [pass], { premultiplied: true });
      return { canvas, at: { x: bounds.x, y: bounds.y, scale: 1 } };
    } catch (error) {
      // An element that can't be painted fails the frame with its own error, as it does without space.
      if (unpainted) throw unpainted.error;
      if (strict) throw gpuFailure("3D", error);
      // No GPU at all says more than any other failure of the frame.
      if (!this.failure || error instanceof GpuUnavailable) this.failure = { error };
      return landedFlat(picture.paint());
    }
  }

  /** Once a frame is drawn: lets go of the pictures it didn't use, and tells of what failed in it. */
  sweep(): void {
    const { gpu, retry, onFailure } = this.options;
    const { failure, failedBefore } = this;
    this.failure = null;
    this.failedBefore = failure !== null;
    gpu?.sweep();
    if (!failure) return;
    if (failedBefore || failure.error instanceof GpuUnavailable) onFailure(failure.error);
    else retry();
  }
}
