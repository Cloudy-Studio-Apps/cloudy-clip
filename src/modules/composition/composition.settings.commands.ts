import { z } from "zod";
import { defineCommand } from "@/core";
import { elementRef } from "@/modules/element";
import {
  compositionClips,
  compositionContent,
  frameDuration,
  IDENTITY_TRANSFORM,
  projectRef,
  requireComposition,
  scaleMasks,
  scalePath,
} from "@/modules/project";
import { checkFormat, checkLength, compositionId, settings } from "./composition.guards";
import {
  depthFactors,
  pictureFactors,
  scaleKeys,
  scaleSpace,
  scaleTransform,
} from "./logic/resize";

/** Changes a composition's name, format, background or length. */
export const setSettings = defineCommand({
  id: "composition.setSettings",
  label: "Composition settings",
  description:
    "Changes a composition's settings: name, format ({ width, height, fps }), background, duration (microseconds) and extendToFit. A duration without extendToFit turns Extend to fit off, so the length you set holds. When the size changes clips keep their positions, unless resize is scale, which keeps each in the same proportion of the frame; a picture that follows the frame (a solid with no size of its own) is left alone, since it already fits. A clip's 3D depth (space.depth) and its keys scale by the height's ratio, so a card shows as large as before at any aspect. Returns the composition.",
  undoable: true,
  input: z.object({
    compositionId,
    ...settings,
    resize: z
      .enum(["keep", "scale"])
      .optional()
      .describe("When the size changes: keep clips' positions (default), or scale them with it"),
  }),
  run(ctx, { compositionId: id, resize, ...input }) {
    const { store } = ctx.require(projectRef);
    const elements = ctx.require(elementRef);
    const state = store.getState();
    const before = requireComposition(state, id).format;
    if (input.format) checkFormat(input.format);
    if (input.duration !== undefined) checkLength(input.duration, input.format ?? before);
    const clips = input.format && resize === "scale" ? compositionClips(state, id) : [];
    ctx.mutate(store, (draft) => {
      for (const clip of clips) {
        const { id: clipId, kind, transform, space } = clip;
        const definition = elements.get(kind)?.definition;
        const fit = definition?.picture?.fit;
        // Every card moves in depth with the frame, whatever its picture does.
        if (space?.depth) draft.clips[clipId]!.space = scaleSpace(space, before, input.format!);
        let factors: Record<string, number> = depthFactors(before, input.format!);
        if (fit && definition.supports?.transform) {
          const follows = definition.picture?.followsFrame?.(clip) === true;
          // A fitted picture refits to the new frame, so its masks scale with it; a natural-size one
          // (text, stickers) is scaled by its transform below, which carries its masks already.
          // shortcut: a fit that isn't uniform keeps masks round, upgrade if masks must stretch.
          if (fit !== "none" || follows) {
            Object.assign(
              draft.clips[clipId]!,
              scaleMasks(
                clip,
                Math.min(input.format!.width / before.width, input.format!.height / before.height),
              ),
            );
          }
          // The transform and its keys already track the frame for a picture that follows it.
          if (!follows) {
            draft.clips[clipId]!.transform = scaleTransform(
              transform ?? IDENTITY_TRANSFORM,
              fit,
              before,
              input.format!,
            );
            factors = pictureFactors(fit, before, input.format!);
          }
        }
        const keys = scaleKeys(draft.clips[clipId]!.animation, factors);
        if (keys) draft.clips[clipId]!.animation = keys;
      }
      if (input.format && resize === "scale") {
        const kx = input.format.width / before.width;
        const ky = input.format.height / before.height;
        for (const path of Object.values(draft.paths ?? {})) {
          if (path.compositionId === id) draft.paths![path.id] = scalePath(path, kx, ky);
        }
        // Styles' positions scale like a text clip's (fit none), so cues following them still do.
        for (const style of Object.values(draft.subtitleStyles ?? {})) {
          if (style.compositionId !== id) continue;
          const { x, y } = scaleTransform(
            { ...IDENTITY_TRANSFORM, ...style.position },
            "none",
            before,
            input.format,
          );
          draft.subtitleStyles![style.id] = { ...style, position: { x, y } };
        }
      }
      const composition = draft.compositions[id]!;
      if (input.name !== undefined) composition.name = input.name;
      if (input.format !== undefined) composition.format = input.format;
      if (input.background !== undefined) composition.background = input.background;
      if (input.duration !== undefined) {
        composition.duration = input.duration;
        composition.extendToFit = false;
      }
      if (input.extendToFit !== undefined) composition.extendToFit = input.extendToFit;
    });
    return store.getState().compositions[id];
  },
});

/** Makes a composition the one that opens first and is exported later. */
export const setMain = defineCommand({
  id: "composition.setMain",
  label: "Set as Main",
  description:
    "Makes a composition Main: the one that opens with the project and is exported later.",
  undoable: true,
  input: z.object({ compositionId }),
  run(ctx, { compositionId: id }) {
    const { store } = ctx.require(projectRef);
    requireComposition(store.getState(), id);
    ctx.mutate(store, (draft) => {
      draft.mainCompositionId = id;
    });
  },
});

/** Sets a composition's length to the end of its last clip, once. */
export const extendToFitOnce = defineCommand({
  id: "composition.extendToFit",
  label: "Extend to fit",
  description:
    "Sets a composition's length to the end of its last clip, once. It stays a fixed length afterwards.",
  undoable: true,
  input: z.object({ compositionId }),
  run(ctx, { compositionId: id }) {
    const { store } = ctx.require(projectRef);
    const { format } = requireComposition(store.getState(), id);
    const end = Math.max(compositionContent(store.getState(), id), frameDuration(format));
    ctx.mutate(store, (draft) => {
      draft.compositions[id]!.duration = end;
    });
  },
});
