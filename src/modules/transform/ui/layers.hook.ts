import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { LOCAL_ACTOR, useModule } from "@/core";
import { fontsRef } from "@/modules/fonts";
import { mediaRef } from "@/modules/media";
import { onPressInPlay, previewRef } from "@/modules/preview";
import { canvasTextMeasure, elementRef } from "@/modules/element";
import { projectRef, type MediaId, type PictureSize } from "@/modules/project";
import { visibleLayers } from "../logic/layers";
import type { VisibleLayer } from "../transform.types";
import { watchDrags } from "./drag.watch";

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
  const { playback, propsOverride, picture } = useModule(previewRef);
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
          picture.view.getState().flat.length > 0,
        )
      : [];
  }, [elements, media, measure, picture, playback, project, view, propsOverride]);
}

/**
 * Pictures (video and text) on screen at the playhead, top-most first. It renders when the list changes
 * by an edit, a live value, a seek, a file read, a font or a tool that has clips drawn flat; while it plays
 * only at an edit and when other pictures are shown (at cuts), never because one moves. What has to stay on a
 * picture then is moved by hand (`useLayerMoves`). The list is brought up to date on a pause and as a press
 * starts, so a handler of a press always has the pictures where they are.
 */
export function useVisibleLayers(): VisibleLayer[] {
  const { store: project, view } = useModule(projectRef);
  const media = useModule(mediaRef);
  const fonts = useModule(fontsRef);
  const { playback, onPropsOverride, picture } = useModule(previewRef);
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
    const follow = () => {
      if (!playback.isPlaying() || shownIn(read()) !== shown) update();
    };
    const stops = [
      playback.onTime(follow),
      onPressInPlay(playback, update),
      project.subscribe(update),
      view.store.subscribe(update),
      onPropsOverride(follow),
      picture.view.subscribe(({ flat }, before) => flat !== before.flat && update()),
      media.probes.subscribe(update),
      // A font that arrives changes the text's size: measure again so the box matches the picture.
      fonts.onLoaded(update),
    ];
    return () => stops.forEach((stop) => stop());
  }, [fonts, media, picture, playback, project, read, view, onPropsOverride]);

  return layers;
}

/**
 * Keeps what a tool draws on the pictures of `useVisibleLayers` in place while they move: `move` gets them
 * on every tick of the playhead and writes to the DOM. Also after a render while it plays, whose list
 * may be from before. While a drag that started inside `root` runs, what it draws is left to the drag.
 */
export function useLayerMoves(
  move: (layers: VisibleLayer[]) => void,
  root?: RefObject<Element | null>,
): void {
  const { playback } = useModule(previewRef);
  const read = useLayerReader();
  const latest = useRef(move);
  const isDragging = useRef<() => boolean>(() => false);
  useLayoutEffect(() => {
    latest.current = move;
    if (playback.isPlaying() && !isDragging.current()) move(read());
  });
  useEffect(() => {
    let missed = false;
    const write = () => {
      missed = isDragging.current();
      if (!missed) latest.current(read());
    };
    // Paused during the drag, no tick would put right what it left. Next frame: its edit is saved by then.
    const drags = root && watchDrags(root, () => missed && requestAnimationFrame(write));
    if (drags) isDragging.current = drags.running;
    const stop = playback.onTime(write);
    return () => {
      stop();
      drags?.stop();
    };
  }, [playback, read, root]);
}
