/** Draws one clip of a frame where it lands, with its masks, matte, mixes, place in space, blend mode and opacity. */
import {
  clipComposite,
  clipSpace,
  clipTransform,
  IDENTITY_COMPOSITE,
  isInSpace,
  spacePlace,
  transformScale,
  usableMatte,
  type ClipMask,
  type ClipPlacement,
  type MaskId,
  type MaskMapping,
} from "@/modules/project";
import { cardScale } from "../logic/card";
import { liveMasks } from "../logic/masks";
import { stillVersion } from "../logic/still";
import { landedFlat } from "./engine.cards";
import { cutLayer, landLayer } from "./engine.composite";
import type {
  ClipDrawer,
  ClipDrawing,
  ClipPainterOptions,
  ClipSurface,
  LandedPicture,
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
    const { mattes: files, maskPainter, clipMixer, mixGpu, cards } = this.tools;
    const { project, format, time, kx, ky, mix, alone, flat, transforms, pathOf, paint } = drawing;
    const whole = (ctx: CanvasRenderingContext2D) => ({ ctx, kx, ky, left: 0, top: 0 });
    // `blend` is false under a junction: the picture has no backdrop there (see `drawTrack`).
    return (on, clip, blend = true) => {
      const composite = clipComposite(clip);
      // Nothing to see: faded out, or hidden by its motion.
      if (composite.opacity === 0) return;
      const transform = transforms.get(clip.id) ?? clipTransform(clip);
      const place = spacePlace(format, clipSpace(clip), transform);
      const card = flat ? undefined : place;
      // Seen from its edge.
      if (card && !card.toFlat) return;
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
      // The saved clip says so too: one turned by keys is cut in the same order on a frame where it is flat.
      // So is one shown flat for a tool.
      const inSpace = !!place || isInSpace(project.clips[clip.id] ?? clip);
      const plain = !inSpace && mode === "normal" && composite.opacity === 1;
      if (plain && masks.length === 0 && !matte && steps.length === 0) {
        paint(() => whole(on), clip);
        return;
      }
      const landing = { mode, opacity: composite.opacity };
      const cutMasks = (surface: PictureSurface, mapping: MaskMapping) => {
        const { ctx: layer, kx: x, ky: y } = surface;
        const at = onSurface(mapping, surface);
        const alpha = maskPainter.masks(layer.canvas, masks, at, x, y, frames);
        if (alpha) cutLayer(layer, alpha, "destination-in");
      };
      /** `at`: where the frame's corner is on the layer, and the layer's px per px of the frame. */
      const cutMatte = (layer: CanvasRenderingContext2D, at?: LandedPicture["at"]) => {
        if (!matte || !clip.matte) return;
        const { canvas, op } = maskPainter.matte(matte, clip.matte);
        cutLayer(layer, canvas, op, at);
      };
      if (!inSpace && steps.length === 0) {
        const layer = whole(mix.layer());
        const mapping = paint(() => layer, clip);
        if (mapping) {
          cutMasks(layer, mapping);
          cutMatte(layer.ctx);
        }
        landLayer(on, layer.ctx.canvas, landing);
        return;
      }
      const path = pathOf(clip);
      const scale = transformScale(transform);
      const density = (picture: ClipPlacement) => (card ? cardScale(card, picture) : 1);
      /** The clip's surface with its masks and mixes on it; null when nothing was drawn. */
      const painted = () => {
        let box: ClipSurface | undefined;
        const mapping = paint((picture, overflow) => {
          const k = density(picture);
          return (box = clipMixer.open(path, steps, picture, kx, ky, scale, overflow, k));
        }, clip);
        if (!box || !mapping) return null;
        cutMasks(box, mapping);
        if (!inSpace) cutMatte(box.ctx, { x: -box.left, y: -box.top, scale: box.shrink });
        return clipMixer.run(path, box, format, mixGpu);
      };
      let seen: LandedPicture | null;
      // What is cut or redrawn on its surface isn't kept; the matte comes after it.
      const still = card && masks.length + steps.length === 0 && drawing.still(clip, transform);
      if (still) {
        const box = clipMixer.box(still.place, kx, ky, still.overflow, density(still.place));
        const version = stillVersion(still, box, format);
        const kept = { key: path, version, final: still.final };
        seen = cards.run({ box, paint: () => painted()!, still: kept }, card, format, kx, ky);
      } else {
        const surface = painted();
        if (!surface) return;
        const moving = { box: surface, paint: () => surface };
        seen = card ? cards.run(moving, card, format, kx, ky) : landedFlat(surface);
      }
      if (!seen) return;
      if (!inSpace || !matte) {
        landLayer(on, seen.canvas, landing, seen.at);
        return;
      }
      // In space the matte cuts what is seen. The picture may be on the GPU's canvas, which a luma matte
      // takes next, so it is on the layer first.
      const layer = mix.layer();
      landLayer(layer, seen.canvas, IDENTITY_COMPOSITE, seen.at);
      cutMatte(layer);
      landLayer(on, layer.canvas, landing);
    };
  }
}
