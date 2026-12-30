// WebKitGTK spike not run; the cut picture drawn into a small scratch canvas and scaled back up unsmoothed (ruling R1).
import type { MixEnv, MixFn } from "@/modules/junction";
import { clamp01, bump } from "../logic/easing";
import { transitionConfig } from "../transition.config";
import { defineTransitionPreset } from "../transition.points";
import { ghostCanvas } from "./presets.cache";
import { areaOf, drawOnly } from "./presets.mask";
import { intensityProp } from "./presets.props";

/** The mix with blocks of up to 64 of these canvas px. */
const blocks =
  (unitOf: (env: MixEnv) => number): MixFn =>
  (ctx, a, b, progress, props, env) => {
    if (progress <= 0) return drawOnly(ctx, a);
    if (progress >= 1) return drawOnly(ctx, b);
    const { width, height } = ctx.canvas;
    const source = progress < 0.5 ? a : b;
    const size = 1 + 63 * clamp01(Number(props.intensity ?? 0.6)) * bump(progress);
    const k = Math.max(1, size * unitOf(env));
    const area = areaOf(ctx, env);
    // A clip shrunk to almost nothing would ask for a huge scratch canvas.
    if (Math.min(area.width, area.height) < transitionConfig.pixelate.least) {
      return drawOnly(ctx, source);
    }
    // Blocks over the area, and how many more it takes on each side of it to fill the canvas.
    const w = Math.max(1, Math.round(area.width / k));
    const h = Math.max(1, Math.round((area.height * w) / area.width));
    const left = Math.ceil((area.x * w) / area.width);
    const top = Math.ceil((area.y * h) / area.height);
    const cols = left + Math.ceil(((width - area.x) * w) / area.width);
    const rows = top + Math.ceil(((height - area.y) * h) / area.height);
    const x = area.x - (left * area.width) / w;
    const y = area.y - (top * area.height) / h;
    const small = ghostCanvas(ctx.canvas, Math.max(width, cols), Math.max(height, rows));
    if (!small) return drawOnly(ctx, source);
    small.ctx.save();
    small.ctx.globalCompositeOperation = "copy";
    small.ctx.globalAlpha = 1;
    small.ctx.imageSmoothingEnabled = false;
    small.ctx.drawImage(
      source,
      (-x * w) / area.width,
      (-y * h) / area.height,
      (width * w) / area.width,
      (height * h) / area.height,
    );
    small.ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      small.canvas,
      0,
      0,
      cols,
      rows,
      x,
      y,
      (cols * area.width) / w,
      (rows * area.height) / h,
    );
    ctx.restore();
  };

/** a turns into big blocks, cuts to b by the middle, and b sharpens again; intensity is the block size at the cut. */
export const pixelatePreset = defineTransitionPreset({
  id: "pixelate",
  name: "Pixelate",
  category: "distort",
  alone: { cuts: true },
  properties: { intensity: intensityProp() },
  defaults: () => ({ intensity: 0.6 }),
  // In output px, so a preview smaller than the frame shows the blocks an export has.
  mix: blocks(({ kx, ky }) => Math.max(kx, ky)),
  // A tile is too small for blocks at its scale.
  thumbnail: blocks(() => 1),
});
