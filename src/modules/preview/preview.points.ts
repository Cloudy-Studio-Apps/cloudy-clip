import { definePoint } from "@/core";
import type {
  ClipMix,
  FrameFilter,
  MaskSource,
  PictureFilter,
  PreviewOverlay,
} from "./preview.types";

/** Layers over the preview frame (selection boxes, guides). The preview panel reads them. */
export const previewOverlays = definePoint<PreviewOverlay>("preview.overlays", {
  keyOf: (overlay) => overlay.id,
});

/**
 * GPU passes on a clip's own picture before it lands (a clip's color grade), keyed by id. Every
 * engine reads them: the live preview, captures and export.
 */
export const pictureFilters = definePoint<PictureFilter>("preview.pictureFilters", {
  keyOf: (filter) => filter.id,
});

/**
 * GPU passes on a composition's composed frame (a whole-timeline grade), at the top level and in
 * each placement, keyed by id. Every engine reads them.
 */
export const frameFilters = definePoint<FrameFilter>("preview.frameFilters", {
  keyOf: (filter) => filter.id,
});

/**
 * What redraws a clip's own picture at a time (a mask it enters through, a glitch), after its masks and
 * matte and before it lands with its blend mode and opacity, keyed by id. Those of a clip run one after another,
 * in contribution order, on canvases the size of its box. Every engine reads them.
 */
export const clipMixes = definePoint<ClipMix>("preview.clipMixes", {
  keyOf: (mix) => mix.id,
});

/**
 * Where masks of a shape kind get their matte from (`automask` gives the auto kind's), keyed by
 * the kind. Every engine reads them: the live preview and captures draw `url`; export waits on
 * `prepare` first.
 */
export const maskSources = definePoint<MaskSource>("preview.maskSources", {
  keyOf: (source) => source.kind,
});
