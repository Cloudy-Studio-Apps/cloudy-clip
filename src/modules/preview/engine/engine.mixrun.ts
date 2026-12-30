/** Runs one mix, a junction's or a clip's, and how it reaches the GPU. */
import { createLogger } from "@/core";
import type { MixEnv, MixGpu } from "@/modules/junction";
import { GpuUnavailable } from "../gpu/gpu.errors";
import type { GpuRunner } from "../gpu/gpu.types";
import { seededRandom } from "../logic/random";
import type { MixCall, MixGpuHost } from "./engine.types";

const log = createLogger("preview.mix");

/** `MixEnv.withoutGpu` in a capture or an export, which never writes a mix's plainer look. */
const unavailable = (): never => {
  throw new GpuUnavailable();
};

/**
 * How an engine's mixes reach `runner`, made once per engine. In a capture or an export
 * (`strict`) any error of a GPU run becomes `GpuUnavailable`, so `runMix` fails the frame
 * rather than drawing the pictures plainly; `withoutGpu` throws there too.
 */
export function createMixGpuHost(
  runner: GpuRunner | undefined,
  strict: boolean,
  withoutGpu: () => void,
): MixGpuHost {
  const run: MixGpu["run"] = (sources, size, passes) => {
    if (!runner) throw new GpuUnavailable();
    // The sources are the pool's canvases (and canvases a mix made), all uploadable.
    const pictures = sources as readonly TexImageSource[];
    if (!strict) return runner.run(pictures, size, passes);
    try {
      return runner.run(pictures, size, passes);
    } catch (error) {
      if (error instanceof GpuUnavailable) throw error;
      const reason = error instanceof Error ? error.message : String(error);
      throw new GpuUnavailable(
        `A transition or an animation failed on the graphics card: ${reason}`,
        {
          cause: error,
        },
      );
    }
  };
  return {
    runner,
    gpu: runner ? { run } : undefined,
    strict,
    withoutGpu: strict ? unavailable : withoutGpu,
  };
}

/**
 * Runs a mix of `a` and `b` onto the whole of `target`, for a junction or a clip. It gets `gpu`'s runner while
 * that is available; in a capture or an export (`strict`) doing without it throws `GpuUnavailable`, which
 * fails the frame rather than drawing the 2D look. A mix that throws anything else is logged once per `owner`
 * and both pictures are drawn plainly.
 */
export function runMix(
  target: CanvasRenderingContext2D,
  a: HTMLCanvasElement,
  b: HTMLCanvasElement,
  { name, mix, progress, props, seed, elapsed, clip, format, kx, ky }: MixCall,
  gpu: MixGpuHost,
  owner: { reported: boolean },
): void {
  // A fresh generator each frame, from the same seed: the same noise on every frame.
  const env: MixEnv = {
    format,
    clip,
    kx,
    ky,
    random: seededRandom(seed),
    elapsed,
    gpu: gpu.runner?.available ? gpu.gpu : undefined,
    withoutGpu: gpu.withoutGpu,
  };
  target.save();
  try {
    target.setTransform(1, 0, 0, 1, 0, 0);
    mix(target, a, b, progress, props, env);
  } catch (error) {
    if (gpu.strict && error instanceof GpuUnavailable) throw error;
    if (!owner.reported) {
      owner.reported = true;
      log.error(`"${name}" failed to mix; drawing its pictures plainly`, error);
    }
    // Whatever the mix drew is undone by the restore below; show both pictures plainly.
    target.setTransform(1, 0, 0, 1, 0, 0);
    target.globalAlpha = 1;
    target.globalCompositeOperation = "source-over";
    target.drawImage(a, 0, 0);
    target.drawImage(b, 0, 0);
  } finally {
    target.restore();
  }
}
