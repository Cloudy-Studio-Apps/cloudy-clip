import { useEffect, useRef } from "react";
import { useStore } from "zustand";
import { deepEqual, notify, useModule } from "@/core";
import { mediaRef } from "@/modules/media";
import { previewRef } from "@/modules/preview";
import { MARKER_COLORS, MARKER_HEX, projectRef, type AutoPrompt } from "@/modules/project";
import { useLayerMoves } from "@/modules/transform";
import { frameSource } from "../automask.frame";
import { automaskRef } from "../automask.ref";
import { decodeMask, paintPicking } from "./picking.paint";
import type { PickingFrameArgs } from "./picking.types";

const HELP =
  "Click adds, Alt+click takes away, drag a box. Keys: 1-4 views, [ ] problems, Esc done.";
const NONE = "No mask on this frame yet: click the thing, or track.";

/**
 * Paints the picking view of the frame under the playhead onto the layer's canvas, straight from
 * the playhead, the live track frames and the status (no React state per frame): a clicked frame's
 * mask, a tracked frame's, or while tracking the latest live frame. Also keeps the layer's hint and
 * its Clear button (disabled on a frame with no clicks) up to date. Returns the clicks of the
 * frame shown now, for the click that adds to them.
 */
export function usePickingFrame({
  canvas,
  root,
  clip,
  mask,
  layer,
  format,
  picking,
}: PickingFrameArgs) {
  const { service, ui, status } = useModule(automaskRef);
  const media = useModule(mediaRef);
  const project = useModule(projectRef).store;
  const { playback } = useModule(previewRef);
  const view = useStore(ui, (s) => s.view);
  const shape = mask?.shape.kind === "auto" ? mask.shape : null;
  const color = MARKER_HEX[mask?.color ?? MARKER_COLORS[0]];
  const key = clip && mask ? `${clip.id}/${mask.id}` : null;
  const prompt = useRef<AutoPrompt | null>(null);
  const cache = useRef<{ key: string; image: HTMLImageElement; prompt: AutoPrompt | null } | null>(
    null,
  );
  /** Where the picture is, and what draws the view on it again: while it plays it moves without a render. */
  const place = useRef(layer);
  const repaint = useRef<(() => void) | null>(null);
  useLayerMoves((layers) => {
    const now = layers.find((l) => l.clipId === clip?.id);
    if (!now || deepEqual(now.transform, place.current?.transform)) return;
    place.current = now;
    repaint.current?.();
  });

  useEffect(() => {
    const el = canvas.current;
    if (!el || !layer) return;
    place.current = layer;
    let run = 0;
    let shown: string | null = null;
    let failed: string | null = null;
    const show = (id: string, image: HTMLImageElement | null, clicks: AutoPrompt | null) => {
      shown = id;
      prompt.current = clicks;
      repaint.current = () => {
        const at = place.current ?? layer;
        paintPicking(el, { format, layer: at, view, color, mask: image, prompt: clicks });
      };
      repaint.current();
      const text = root.current?.querySelector<HTMLElement>("[data-hint]");
      if (text) text.textContent = !picking ? "" : image ? HELP : NONE;
      const clear = root.current?.querySelector<HTMLButtonElement>("[data-clear]");
      if (clear) clear.disabled = !clicks;
    };
    const refresh = async () => {
      const mine = ++run;
      const live = key ? ui.getState().live[key] : undefined;
      if (
        live &&
        key &&
        ui.getState().follow &&
        status.getState().masks[key]?.state === "tracking"
      ) {
        const id = `live${live.at}`;
        if (id === shown) return;
        const image = await decodeMask(live.png).catch(() => null);
        if (mine === run && image) show(id, image, null);
        return;
      }
      const source =
        clip && shape
          ? frameSource(service, media, project.getState(), clip, shape, playback.getTime())
          : null;
      if (!source) return shown === "none" ? undefined : show("none", null, null);
      if (source.key === shown) return;
      try {
        if (cache.current?.key !== source.key) {
          const { mask: made, prompt: clicks } = await source.load();
          const image = await decodeMask(made.png);
          cache.current = { key: source.key, image, prompt: clicks };
        }
        if (mine === run) show(source.key, cache.current.image, cache.current.prompt);
      } catch (error) {
        // A tracked frame that isn't there yet is expected; a clicked frame failing is not.
        if (mine !== run) return;
        show("none", null, null);
        if (source.key.startsWith("p") && failed !== source.key) {
          failed = source.key;
          notify(
            "error",
            `The mask of this frame couldn't be made: ${String((error as Error)?.message ?? error)}`,
          );
        }
      }
    };
    const stops = [
      playback.onTime(() => void refresh()),
      ui.subscribe((next, before) => {
        if (key && (next.live[key] !== before.live[key] || next.follow !== before.follow))
          void refresh();
      }),
      status.subscribe((next, before) => {
        if (key && next.masks[key]?.state !== before.masks[key]?.state) void refresh();
      }),
    ];
    return () => {
      run++;
      repaint.current = null;
      for (const stop of stops) stop();
    };
  }, [
    canvas,
    clip,
    color,
    format,
    key,
    layer,
    media,
    picking,
    playback,
    project,
    root,
    service,
    shape,
    status,
    ui,
    view,
  ]);

  return prompt;
}
