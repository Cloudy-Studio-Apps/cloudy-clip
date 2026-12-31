import type { Micros } from "@/core";
import { canvasTextMeasure, type TextMeasure } from "@/modules/element";
import type { FontRequest } from "@/modules/fonts";
import {
  clipPlacement,
  clipShownAt,
  clipTransform,
  formatOf,
  IDENTITY_TRANSFORM,
  type Clip,
  type MediaId,
  type PictureSize,
  type ProjectState,
} from "@/modules/project";
import { pictureSource } from "@/modules/transform";
import { motionConfig } from "./motion.config";
import type { PictureNow } from "./motion.convert.types";
import type { ClipPicture, MadePicture, PictureDeps, TakenPicture } from "./motion.types";

const { size: longest, poll, slowPoll, limit } = motionConfig.picture;
const elsewhere: readonly (keyof Clip)[] = motionConfig.picture.elsewhere;

/** The moment a clip's picture is taken at: its middle, away from how it enters and leaves. */
export const pictureTime = (clip: Clip): Micros => clip.start + Math.floor(clip.duration / 2);

/** Whether a clip changed only in what its picture leaves out. */
export function looksSame(a: Clip, b: Clip): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)] as (keyof Clip)[]);
  return a === b || [...keys].every((key) => elsewhere.includes(key) || a[key] === b[key]);
}

/** A taken picture as the tiles draw it, for the clip as it is now. */
export const pictureOf = (clip: Clip, { image }: TakenPicture): ClipPicture => ({
  image,
  transform: clipTransform(clipShownAt(clip, pictureTime(clip))),
});

/** The size and fit of a clip's picture, the clip being as it is at the moment; undefined while its size isn't known. */
export function pictureNow(
  { elements, media }: Pick<PictureDeps, "elements" | "media">,
  state: ProjectState,
  clip: Clip,
): PictureNow | undefined {
  const fit = elements.get(clip.kind)?.definition.picture?.fit;
  const sizeOf = (id: MediaId) => {
    const { width, height } = media.getProbe(id) ?? {};
    return width && height ? { width, height } : undefined;
  };
  let measure: TextMeasure | undefined;
  const source = pictureSource(state, clip, elements, sizeOf, (...text) => {
    measure ??= canvasTextMeasure(document.createElement("canvas").getContext("2d"));
    return measure(...text);
  });
  return fit && source ? { source, fit } : undefined;
}

/** A canvas for a picture of this size, its longest side `picture.size`, and its px per px of the picture. */
function canvasFor({ width, height }: PictureSize) {
  const scale = longest / Math.max(width, height, 1);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  return { canvas, scale };
}

/**
 * A clip that draws itself (text, a sticker, a solid): its own `draw` on a small transparent canvas. While a
 * font or a sticker loads it waits; past `picture.limit` it gives what there is, and the whole one once it
 * has come.
 */
async function* drawn(
  { elements, fonts }: PictureDeps,
  state: ProjectState,
  clip: Clip,
  signal: AbortSignal,
): AsyncGenerator<MadePicture> {
  const picture = elements.get(clip.kind)?.definition.picture;
  if (!picture?.size || !picture.draw) return;
  const format = formatOf(state, clip);
  const at = pictureTime(clip);
  const props = elements.resolve(clipShownAt(clip, at), format);
  const measure = canvasTextMeasure(document.createElement("canvas").getContext("2d"));
  const time = at - clip.start;
  const deadline = performance.now() + limit;
  let given = false;
  while (!signal.aborted) {
    const size = picture.size(props, { format, measure });
    const { canvas, scale } = canvasFor(size);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let loading = picture.ready?.(props, { time }) === false;
    picture.draw(ctx, props, {
      format,
      placement: {
        cx: size.width / 2,
        cy: size.height / 2,
        ...size,
        rotation: 0,
        flipX: false,
        flipY: false,
      },
      time,
      duration: clip.duration,
      still: true,
      kx: scale,
      ky: scale,
      measure,
      ensureFont(request) {
        const ready = fonts.ensure(request as FontRequest);
        // One that can't be had is drawn with another for good.
        if (!ready && fonts.status(request as FontRequest) !== "missing") loading = true;
        return ready;
      },
    });
    const late = performance.now() > deadline;
    if (!loading || (late && !given)) {
      given = true;
      yield { image: canvas, source: size };
    }
    if (!loading) return;
    await new Promise((resolve) => setTimeout(resolve, late ? slowPoll : poll));
  }
}

/** A file's or a composition's: one capture of the clip alone, cut to where it lands in the frame. */
async function captured(
  { media, preview }: PictureDeps,
  state: ProjectState,
  clip: Clip,
): Promise<MadePicture | undefined> {
  const probe = clip.mediaId ? media.getProbe(clip.mediaId) : undefined;
  const inner = clip.compositionRef && state.compositions[clip.compositionRef]?.format;
  const { width, height } = inner || (probe ?? {});
  const compositionId = state.tracks[clip.trackId]?.compositionId;
  if (!width || !height || compositionId === undefined) return undefined;
  const data = await preview.captureAt(pictureTime(clip), compositionId, {
    only: clip.id,
    bare: true,
  });
  const frame = new Image();
  frame.src = `data:image/png;base64,${data}`;
  await frame.decode();
  const place = clipPlacement(formatOf(state, clip), { width, height }, IDENTITY_TRANSFORM);
  const { canvas } = canvasFor(place);
  canvas
    .getContext("2d")
    ?.drawImage(
      frame,
      place.cx - place.width / 2,
      place.cy - place.height / 2,
      place.width,
      place.height,
      0,
      0,
      canvas.width,
      canvas.height,
    );
  return { image: canvas, source: { width, height } };
}

/**
 * Small pictures of a clip as it is without its motion, its place and its turn, each better than the one
 * before: drawn by the clip itself where it can, else one captured frame. None when there is none to take,
 * and no more once `signal` is aborted. Rejects like `captureAt`.
 */
export async function* takePictures(
  deps: PictureDeps,
  state: ProjectState,
  clip: Clip,
  signal: AbortSignal,
): AsyncGenerator<TakenPicture> {
  const picture = deps.elements.get(clip.kind)?.definition.picture;
  if (!picture) return;
  const { fit } = picture;
  if (picture.draw) {
    for await (const made of drawn(deps, state, clip, signal)) yield { look: clip, fit, ...made };
    return;
  }
  const made = await captured(deps, state, clip);
  if (made && !signal.aborted) yield { look: clip, fit, ...made };
}
