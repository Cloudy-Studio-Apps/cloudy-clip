import { CommandFailure, type McpToolContext } from "@/core";
import { mediaRef } from "@/modules/media";
import { previewRef } from "@/modules/preview";
import { MARKER_HEX, clipTransform, formatOf, placedClip, projectRef } from "@/modules/project";
import { frameSource } from "./automask.frame";
import { requireShown } from "./automask.prompt";
import { automaskRef } from "./automask.ref";
import type { AutomaskUi } from "./automask.types";
import { fromSourcePoint } from "./logic/picture";
import { decodeMask, paintPicking } from "./ui/picking.paint";

/** The widest a look is drawn: it is for an agent's eyes, not for export. */
const MAX_WIDTH = 1280;

const load = async (data: string) => {
  const image = new Image();
  image.src = `data:image/png;base64,${data}`;
  await image.decode();
  return image;
};

/**
 * The frame at `at` (the caller's playhead by default) as the picking view shows it: the picture
 * (`preview.captureAt`) with the auto mask's frame painted over it by the same code the canvas
 * uses, on an offscreen canvas. A clip in space is flat in it, which is where clicks are read. Returns the
 * PNG (base64), the share of the picture the mask covers (0..1) and the box around it in output px (null when
 * the frame has no mask yet).
 * Fails with `automask.clip_not_found`, `automask.not_found`, `automask.not_media`
 * and `automask.off_picture` (its motion hides the clip then).
 */
export async function lookAtMask(
  ctx: McpToolContext,
  clipId: string,
  maskId: string,
  at: number | undefined,
  view: AutomaskUi["view"],
) {
  const project = ctx.require(projectRef);
  const state = project.store.getState();
  const clip = Object.hasOwn(state.clips, clipId) ? state.clips[clipId] : undefined;
  if (!clip) throw new CommandFailure("automask.clip_not_found", `No clip "${clipId}".`);
  const mask = clip.masks && Object.hasOwn(clip.masks, maskId) ? clip.masks[maskId] : undefined;
  if (!mask || mask.shape.kind !== "auto") {
    throw new CommandFailure(
      "automask.not_found",
      `Clip "${clipId}" has no auto mask "${maskId}".`,
    );
  }
  const picture = clip.mediaId ? ctx.require(mediaRef).pictureMeta(clip.mediaId) : undefined;
  if (!picture) throw new CommandFailure("automask.not_media", "The clip's file is not read yet.");

  const preview = ctx.require(previewRef);
  const time = at ?? preview.clockFor(ctx.caller.key).getTime();
  requireShown(state, clip, time);
  const base = await load(
    // The clip alone, its masks off and flat: the picture the clicks land on, as the picking view shows it.
    await preview.captureAt(time, project.view.requireOpen(ctx.caller.key).id, {
      only: clipId,
      flat: true,
    }),
  );
  const format = formatOf(state, clip);
  const layer = { source: picture, transform: clipTransform(placedClip(state, clip, time)) };
  const auto = ctx.require(automaskRef);
  const source = frameSource(auto.service, ctx.require(mediaRef), state, clip, mask.shape, time);
  const loaded = source ? await source.load() : null;
  const picked = loaded ? await decodeMask(loaded.mask.png) : null;

  const canvas = document.createElement("canvas");
  canvas.width = Math.min(format.width, MAX_WIDTH);
  canvas.height = Math.round((canvas.width * format.height) / format.width);
  paintPicking(
    canvas,
    {
      format,
      layer,
      view,
      color: MARKER_HEX[mask.color],
      mask: picked,
      prompt: loaded?.prompt ?? null,
    },
    base,
  );

  let coverage = 0;
  let box: { x: number; y: number; width: number; height: number } | null = null;
  if (picked) {
    const { width: w, height: h } = picked;
    const read = document.createElement("canvas");
    read.width = w;
    read.height = h;
    const g = read.getContext("2d", { willReadFrequently: true })!;
    g.drawImage(picked, 0, 0);
    const { data } = g.getImageData(0, 0, w, h);
    let [x0, y0, x1, y1, n] = [w, h, -1, -1, 0];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4]! <= 127) continue;
        n++;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
    coverage = Math.round((n / (w * h)) * 1e4) / 1e4;
    if (n > 0) {
      const corners = [
        { x: x0 / w, y: y0 / h },
        { x: (x1 + 1) / w, y: y0 / h },
        { x: x0 / w, y: (y1 + 1) / h },
        { x: (x1 + 1) / w, y: (y1 + 1) / h },
      ].map((p) => fromSourcePoint(format, layer, p));
      const xs = corners.map((c) => c.x);
      const ys = corners.map((c) => c.y);
      const [left, top] = [Math.round(Math.min(...xs)), Math.round(Math.min(...ys))];
      box = {
        x: left,
        y: top,
        width: Math.round(Math.max(...xs)) - left,
        height: Math.round(Math.max(...ys)) - top,
      };
    }
  }
  return { data: canvas.toDataURL("image/png").split(",")[1]!, time, coverage, box };
}
