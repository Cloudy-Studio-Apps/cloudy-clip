import { useCallback, useEffect, useState } from "react";
import { LOCAL_ACTOR, useModule } from "@/core";
import { fontsRef } from "@/modules/fonts";
import { mediaRef } from "@/modules/media";
import { previewRef } from "@/modules/preview";
import { canvasTextMeasure, elementRef } from "@/modules/element";
import { projectRef, type MediaId, type PictureSize } from "@/modules/project";
import { TRANSFORM_KEYS } from "../logic/commit";
import { visibleLayers } from "../logic/layers";
import type { VisibleLayer } from "../transform.types";

const keyOf = (layers: readonly VisibleLayer[]) =>
  layers
    .map((l) => {
      const t = TRANSFORM_KEYS.map((key) => l.transform[key]).join(",");
      const about = Object.values(l.transform.about ?? {}).join(",");
      return `${l.clipId}${l.matte ? "m" : ""}:${l.source.width}x${l.source.height}@${t}/${about}`;
    })
    .join("|");

/**
 * Pictures (video and text) on screen at the playhead, top-most first. Recomputed on every playhead move,
 * project change, probe change, live props change and font load, but React re-renders only when the
 * list itself changes (at cuts, or a panel's live transform), never per frame of playback.
 */
export function useVisibleLayers(): VisibleLayer[] {
  const { store: project, view } = useModule(projectRef);
  const media = useModule(mediaRef);
  const fonts = useModule(fontsRef);
  const elements = useModule(elementRef);
  const { playback, propsOverride, onPropsOverride } = useModule(previewRef);
  // Text is measured like the engine draws it (a 2D canvas with the same font).
  const [measure] = useState(() =>
    canvasTextMeasure(document.createElement("canvas").getContext("2d")),
  );
  const compute = useCallback((): VisibleLayer[] => {
    const sizeOf = (id: MediaId): PictureSize | undefined => {
      const probe = media.getProbe(id);
      return probe?.width && probe.height
        ? { width: probe.width, height: probe.height }
        : undefined;
    };
    const state = project.getState();
    const open = view.openFor(LOCAL_ACTOR);
    const composition = open === null ? undefined : state.compositions[open];
    return composition
      ? visibleLayers(
          state,
          composition,
          elements,
          sizeOf,
          playback.getTime(),
          measure,
          propsOverride,
        )
      : [];
  }, [elements, media, measure, playback, project, view, propsOverride]);
  // Right on the first render: a tool mounted on demand (mask drawing) must see the layers at once.
  const [layers, setLayers] = useState(compute);

  useEffect(() => {
    let lastKey: string | null = null;
    const update = () => {
      const next = compute();
      const key = keyOf(next);
      if (key === lastKey) return;
      lastKey = key;
      setLayers(next);
    };
    update(); // anything that changed between the render and these subscriptions
    const offTime = playback.onTime(update);
    const offProject = project.subscribe(update);
    const offView = view.store.subscribe(update);
    const offOverride = onPropsOverride(update);
    const offProbes = media.probes.subscribe(update);
    // A font that arrives changes the text's size: measure again so the box matches the picture.
    const offFonts = fonts.onLoaded(update);
    return () => {
      offTime();
      offProject();
      offView();
      offProbes();
      offOverride();
      offFonts();
    };
  }, [compute, fonts, media, playback, project, view, onPropsOverride]);

  return layers;
}
