import { useMemo } from "react";
import { useModule } from "@/core";
import { projectRef, projectConfig } from "@/modules/project";
import { usePreviewTile, type PreviewDraw } from "@/ui";
import { seededRandom } from "../logic/noise";
import { transitionConfig } from "../transition.config";
import type { TransitionPresetDefinition } from "../transition.types";
import { drawSample, sampleColors } from "./thumbnail.draw";

function sampleCanvas(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = transitionConfig.thumbnail.width;
  canvas.height = transitionConfig.thumbnail.height;
  return canvas;
}

/**
 * A preset's thumbnail on a preview tile. The mix always gets the hook's own picture canvases,
 * redrawn every frame, because mask presets draw into `b`.
 */
export function usePresetThumbnail(preset: TransitionPresetDefinition) {
  const project = useModule(projectRef).store;
  const draw = useMemo<PreviewDraw>(() => {
    const { width, height } = transitionConfig.thumbnail;
    const a = sampleCanvas();
    const b = sampleCanvas();
    const aCtx = a.getContext("2d");
    const bCtx = b.getContext("2d");
    return (ctx, progress, elapsed) => {
      if (!aCtx || !bCtx) return;
      const format =
        project.getState().compositions[project.getState().mainCompositionId ?? ""]?.format ??
        projectConfig.format;
      const colors = sampleColors();
      drawSample(aCtx, colors.a, "circle");
      drawSample(bCtx, colors.b, "square");
      ctx.clearRect(0, 0, width, height);
      const mix = preset.thumbnail ?? preset.mix;
      mix(ctx, a, b, progress, preset.defaults(format), {
        format,
        kx: width / format.width,
        ky: height / format.height,
        random: seededRandom(preset.id),
        elapsed,
        // Thumbnails draw outside any engine, with no GPU: the 2D path, and nobody to tell.
        withoutGpu: () => {},
      });
    };
  }, [preset, project]);
  return usePreviewTile(draw, transitionConfig.thumbnail);
}
