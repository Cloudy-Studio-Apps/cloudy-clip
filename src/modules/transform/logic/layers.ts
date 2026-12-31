import type { Micros } from "@/core";
import type { ElementApi, TextMeasure } from "@/modules/element";
import {
  animatedClip,
  clipSpace,
  clipTransform,
  matteTracks,
  motionAt,
  placedClip,
  spacePlace,
  type ClipTransform,
  type Composition,
  type MediaId,
  type PictureSize,
  type PlacedLive,
  type ProjectState,
} from "@/modules/project";
import { transformConfig } from "../transform.config";
import type { CanvasShift, TransformField, VisibleLayer } from "../transform.types";
import { unshift } from "./commit";
import { pictureSource } from "./source";

/** What the path and the motion (`scale`) add to a clip (`placed` over its `own`), or undefined when nothing. */
function shiftOf(placed: ClipTransform, own: ClipTransform, scale = 1): CanvasShift | undefined {
  const shift = {
    x: placed.x - own.x,
    y: placed.y - own.y,
    rotation: placed.rotation - own.rotation,
    scale,
  };
  return shift.x || shift.y || shift.rotation || scale !== 1 ? shift : undefined;
}

/**
 * Pictures on screen at `time` (media clips and elements that draw themselves), top-most first (the order to hit-test
 * in). Video clips whose picture size isn't known yet are left out; text is measured. Elements
 * without the transform group can't be moved on the canvas, so they are left out too, and so are clips
 * their motion hides or shrinks to nothing. With `flat`, as the preview draws then, none has a `place`.
 */
export function visibleLayers(
  state: ProjectState,
  composition: Composition,
  elements: Pick<ElementApi, "get" | "resolve">,
  sizeOf: (mediaId: MediaId) => PictureSize | undefined,
  time: Micros,
  measure: TextMeasure,
  liveProps: (clipId: string) => Record<string, unknown> | undefined = () => undefined,
  flat = false,
): VisibleLayer[] {
  const layers: VisibleLayer[] = [];
  const mattes = matteTracks(state, composition);
  for (const trackId of composition.trackOrder) {
    const track = state.tracks[trackId];
    if (!track || track.kind !== "video" || track.hidden) continue;
    for (const clipId of track.clipIds) {
      const saved = state.clips[clipId];
      if (!saved || saved.disabled) continue;
      if (saved.start > time) break; // sorted by start
      if (time >= saved.start + saved.duration) continue;
      const live = liveProps(clipId) as PlacedLive | undefined;
      const pose = motionAt(state, saved, time, live?.motion);
      if (pose?.hidden) continue;
      // The box sits where the picture is drawn; `shift` is what its path and motion add, so a drag
      // commits what the clip stores.
      const clip = placedClip(state, saved, time, live);
      const transform = clipTransform(clip);
      if (transform.scale * (transform.about?.scale ?? 1) < transformConfig.box.leastScale)
        continue;
      const element = elements.get(clip.kind);
      const picture = element?.definition.picture;
      const group = element?.groups.find((g) => g.id === "transform");
      if (!picture || !group) continue;
      const source = pictureSource(state, clip, elements, sizeOf, measure, live);
      if (!source) continue;
      const layer: VisibleLayer = {
        clipId,
        source,
        fit: picture.fit,
        transform,
        fields: new Set(Object.keys(group.properties) as TransformField[]),
      };
      if (pose || clip.follow?.pathId) {
        const own = clipTransform(animatedClip(saved, time), live?.transform);
        layer.shift = shiftOf(transform, own, pose?.scale);
      }
      if (pose) layer.still = unshift(transform, pose);
      const space = clip.space && !flat ? clipSpace(clip) : undefined;
      const place = space && spacePlace(composition.format, space, transform);
      if (place) Object.assign(layer, { place, space });
      if (mattes.has(trackId)) layer.matte = true;
      layers.push(layer);
    }
  }
  return layers;
}
