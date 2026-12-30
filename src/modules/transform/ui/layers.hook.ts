import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { LOCAL_ACTOR, useModule } from "@/core";
import { fontsRef } from "@/modules/fonts";
import { mediaRef } from "@/modules/media";
import { onPressInPlay, previewRef } from "@/modules/preview";
import { canvasTextMeasure, elementRef } from "@/modules/element";
import { projectRef, type MediaId, type PictureSize } from "@/modules/project";
import { visibleLayers } from "../logic/layers";
import type { VisibleLayer } from "../transform.types";

/** All a gesture reads, `shift` and `still` too: an edit can change those and leave the picture in place. */
const keyOf = (layers: readonly VisibleLayer[]) => JSON.stringify(layers);

/** Which pictures are shown, wherever they are. One squashed flat counts as another: tools drop it. */
const shownIn = (layers: readonly VisibleLayer[]) =>
  layers
    .map(({ clipId, transform: { scaleX, scaleY } }) => `${clipId}${scaleX && scaleY ? "" : "-"}`)
    .join();

/** Reads the pictures on screen at the playhead now, top-most first: for what isn't started by a press. */
export function useLayerReader(): () => VisibleLayer[] {
  const { store: project, view } = useModule(projectRef);
  const media = useModule(mediaRef);
  const elements = useModule(elementRef);
  const { playback, propsOverride } = useModule(previewRef);
  // Text is measured like the engine draws it (a 2D canvas with the same font).
  const [measure] = useState(() =>
    canvasTextMeasure(document.createElement("canvas").getContext("2d")),
  );
  return useCallback((): VisibleLayer[] => {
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
}

/**
 * Pictures (video and text) on screen at the playhead, top-most first. It renders when the list changes
 * by an edit, a live value, a seek, a file read or a font; while it plays only when other pictures are
 * shown (at cuts), never because one moves. What has to stay on a picture then is moved by hand
 * (`useLayerMoves`). The list is brought up to date on a pause and as a press starts, so a handler of
 * a press always has the pictures where they are.
 */
export function useVisibleLayers(): VisibleLayer[] {
  const { store: project, view } = useModule(projectRef);
  const media = useModule(mediaRef);
  const fonts = useModule(fontsRef);
  const { playback, onPropsOverride } = useModule(previewRef);
  const read = useLayerReader();
  // Right on the first render: a tool mounted on demand (mask drawing) must see the layers at once.
  const [layers, setLayers] = useState(read);

  useEffect(() => {
    let lastKey: string | null = null;
    let shown = "";
    const update = () => {
      const next = read();
      const key = keyOf(next);
      if (key === lastKey) return;
      lastKey = key;
      shown = shownIn(next);
      setLayers(next);
    };
    update(); // anything that changed between the render and these subscriptions
    const stops = [
      playback.onTime(() => {
        if (!playback.isPlaying() || shownIn(read()) !== shown) update();
      }),
      onPressInPlay(playback, update),
      project.subscribe(update),
      view.store.subscribe(update),
      onPropsOverride(update),
      media.probes.subscribe(update),
      // A font that arrives changes the text's size: measure again so the box matches the picture.
      fonts.onLoaded(update),
    ];
    return () => stops.forEach((stop) => stop());
  }, [fonts, media, playback, project, read, view, onPropsOverride]);

  return layers;
}

/**
 * Keeps what a tool draws on the pictures of `useVisibleLayers` in place while they move: `move` gets them
 * on every tick of the playhead and writes to the DOM. Also after a render while it plays, whose list
 * may be from before.
 */
export function useLayerMoves(move: (layers: VisibleLayer[]) => void): void {
  const { playback } = useModule(previewRef);
  const read = useLayerReader();
  const latest = useRef(move);
  useLayoutEffect(() => {
    latest.current = move;
    if (playback.isPlaying()) move(read());
  });
  useEffect(() => {
    const stop = playback.onTime(() => latest.current(read()));
    return () => void stop();
  }, [playback, read]);
}
