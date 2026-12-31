/** Draws one clip of a frame where it lands, with its masks, matte, mixes, blend mode and opacity. */
import {
  clipComposite,
  clipTransform,
  transformScale,
  usableMatte,
  type ClipMask,
  type MaskId,
  type MaskMapping,
} from "@/modules/project";
import { liveMasks } from "../logic/masks";
import { cutLayer, landLayer } from "./engine.composite";
import type {
  ClipDrawer,
  ClipDrawing,
  ClipPainterOptions,
  ClipSurface,
  MatteFrame,
  PictureSurface,
} from "./engine.types";

const NO_MATTES: ReadonlyMap<MaskId, MatteFrame> = new Map();

/** A place in the frame as one on a surface that starts at another corner. */
export const onSurface = <P extends { cx: number; cy: number }>(
  place: P,
  on: PictureSurface,
): P => ({
  ...place,
  cx: place.cx - on.left / on.kx,
  cy: place.cy - on.top / on.ky,
});

/** Draws the clips of one engine's frames. It owns nothing: the engine made and disposes what it is given. */
export class ClipPainter {
  constructor(private readonly tools: ClipPainterOptions) {}

  /**
   * Draws clips of the frame `drawing` tells about. `matted` is false on a matte track, whose clips' own
   * mattes are ignored (no chains).
   */
  drawer(drawing: ClipDrawing, matted: boolean): ClipDrawer {
    const { mattes: files, maskPainter, clipMixer, mixGpu } = this.tools;
    const { project, format, time, kx, ky, mix, alone, transforms, pathOf, paint } = drawing;
    const whole = (ctx: CanvasRenderingContext2D) => ({ ctx, kx, ky, left: 0, top: 0 });
    // `blend` is false under a junction: the picture has no backdrop there (see `drawTrack`).
    return (on, clip, blend = true) => {
      const composite = clipComposite(clip);
      // Nothing to see: faded out, or hidden by its motion.
      if (composite.opacity === 0) return;
      const live = drawing.propsOverrides.get(clip.id);
      const mode = blend ? composite.mode : "normal";
      const all = alone
        ? []
        : liveMasks(clip, live?.masks as Record<MaskId, Partial<ClipMask>> | undefined);
      // A mask drawn from a matte file is off while it has none.
      const frames = all.length > 0 ? files.frames(pathOf(clip), format) : NO_MATTES;
      const masks = all.filter((mask) => frames.has(mask.id) || !files.sourced(mask));
      const matteTrack = matted && !alone ? usableMatte(clip, drawing.mattes) : null;
      const matte = matteTrack ? drawing.matteCanvases.get(matteTrack) : undefined;
      const steps = clipMixer.steps(drawing.mixes, clip, time, project);
      const plain = mode === "normal" && composite.opacity === 1;
      if (plain && masks.length === 0 && !matte && steps.length === 0) {
        paint(() => whole(on), clip);
        return;
      }
      const landing = { mode, opacity: composite.opacity };
      const cut = (surface: PictureSurface, mapping: MaskMapping, shrink: number) => {
        const { ctx: layer, kx: x, ky: y } = surface;
        const at = onSurface(mapping, surface);
        const alpha = maskPainter.masks(layer.canvas, masks, at, x, y, frames);
        if (alpha) cutLayer(layer, alpha, "destination-in");
        if (matte && clip.matte) {
          const { canvas, op } = maskPainter.matte(matte, clip.matte);
          cutLayer(layer, canvas, op, { x: -surface.left, y: -surface.top, scale: shrink });
        }
      };
      if (steps.length === 0) {
        const layer = whole(mix.layer());
        const mapping = paint(() => layer, clip);
        if (mapping) cut(layer, mapping, 1);
        landLayer(on, layer.ctx.canvas, landing);
        return;
      }
      const path = pathOf(clip);
      const scale = transformScale(transforms.get(clip.id) ?? clipTransform(clip));
      let box: ClipSurface | undefined;
      const mapping = paint(
        (place, overflow) => (box = clipMixer.open(path, steps, place, kx, ky, scale, overflow)),
        clip,
      );
      if (!box || !mapping) return;
      cut(box, mapping, box.shrink);
      const mixed = clipMixer.run(path, box, format, mixGpu);
      const { left, top, shrink } = mixed;
      const at = { x: left / shrink, y: top / shrink, scale: 1 / shrink };
      landLayer(on, mixed.ctx.canvas, landing, at);
    };
  }
}
