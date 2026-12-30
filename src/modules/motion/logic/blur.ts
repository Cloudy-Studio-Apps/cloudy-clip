/** Drawing a clip blurred, for the Blur preset and for the blur added to any other. */
import type { MixClip, MixEnv } from "@/modules/junction";
import { blurPasses } from "@/modules/preview";
import type { Vec2 } from "@/modules/project";
import { ghostCanvas } from "@/modules/transition";
import { motionConfig } from "../motion.config";

const { room, least, coarse, sigma: finest } = motionConfig.blur;

/** How far a blur reaches past the clip, when it spreads this far at most. */
export function blurRoom(most: number, clip: MixClip): Vec2 {
  const reach = most * room * Math.min(clip.width, clip.height);
  return { x: reach, y: reach };
}

/**
 * Draws a clip's picture blurred over the whole canvas. `spread` is the sigma as a share of the clip's own shorter
 * side, which a turn doesn't change. Without a GPU, a small copy drawn large.
 */
export function drawBlurred(
  ctx: CanvasRenderingContext2D,
  picture: CanvasImageSource,
  spread: number,
  env: MixEnv,
): void {
  const { width, height } = ctx.canvas;
  const clip = env.clip ?? ctx.canvas;
  const sigma = spread * Math.min(clip.width, clip.height);
  if (sigma < least) return void ctx.drawImage(picture, 0, 0, width, height);
  if (!env.gpu) env.withoutGpu();
  const shrink = env.gpu ? Math.ceil(sigma / finest) : Math.max(1, sigma * coarse);
  const size = {
    width: Math.max(1, Math.round(width / shrink)),
    height: Math.max(1, Math.round(height / shrink)),
  };
  const small = ghostCanvas(ctx.canvas, size.width, size.height);
  if (!small) return void ctx.drawImage(picture, 0, 0, width, height);
  small.ctx.globalCompositeOperation = "copy";
  small.ctx.imageSmoothingQuality = "high";
  small.ctx.drawImage(picture, 0, 0, size.width, size.height);
  const passes = blurPasses(sigma / shrink, sigma / shrink);
  const blurred = env.gpu ? env.gpu.run([small.canvas], size, passes) : small.canvas;
  ctx.drawImage(blurred, 0, 0, width, height);
}
