import type { ElementApi, TextMeasure } from "@/modules/element";
import { mergeProps } from "@/modules/element";
import {
  formatOf,
  type Clip,
  type MediaId,
  type PictureSize,
  type PlacedLive,
  type ProjectState,
} from "@/modules/project";

/**
 * The size of a clip's picture before its transform, the clip being as it is at the moment (`animatedClip`), with
 * `live` values over it. Undefined for a clip without one, or while the size of its file isn't known.
 */
export function pictureSource(
  state: ProjectState,
  clip: Clip,
  elements: Pick<ElementApi, "get" | "resolve">,
  sizeOf: (mediaId: MediaId) => PictureSize | undefined,
  measure: TextMeasure,
  live?: PlacedLive,
): PictureSize | undefined {
  const picture = elements.get(clip.kind)?.definition.picture;
  if (picture?.source === "media") {
    const { mediaId } = clip;
    return mediaId && state.media[mediaId]?.kind !== "audio" ? sizeOf(mediaId) : undefined;
  }
  if (picture?.source === "composition") {
    const placed = clip.compositionRef && state.compositions[clip.compositionRef];
    return placed ? { width: placed.format.width, height: placed.format.height } : undefined;
  }
  const format = formatOf(state, clip);
  const resolved = elements.resolve(clip, format);
  return picture?.size?.(live ? mergeProps(resolved, { ...live }) : resolved, { format, measure });
}
