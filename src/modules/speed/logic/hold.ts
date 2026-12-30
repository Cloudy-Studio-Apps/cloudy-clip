import type { Micros } from "@/core";
import {
  animatedClip,
  clipComposite,
  clipTransform,
  followShift,
  formatOf,
  inRange,
  motionAt,
  normalizeRotation,
  placedClip,
  plainTransform,
  type Clip,
  type PictureSize,
  type ProjectState,
} from "@/modules/project";

/**
 * The transform and composite a hold needs to show a clip where it is at `time`, with what its motion
 * adds written in, since the hold has none. `picture` is the size of its picture (only its
 * proportions count); unknown, one that fills the frame is assumed. The scale stays in
 * `scales`, the field's range; a picture smaller than that is as good as gone, so it isn't seen.
 */
export function heldPlace(
  state: ProjectState,
  clip: Clip,
  time: Micros,
  picture: PictureSize | undefined,
  scales: { min?: number; max?: number } = {},
): Pick<Clip, "transform" | "composite"> {
  const baked = animatedClip(clip, time);
  if (!motionAt(state, clip, time)) {
    return {
      ...(baked.transform && { transform: { ...clipTransform(baked) } }),
      ...(baked.composite && { composite: { ...clipComposite(baked) } }),
    };
  }
  const placed = placedClip(state, clip, time);
  const format = formatOf(state, clip);
  const held = plainTransform(format, picture ?? format, clipTransform(placed));
  const scale = inRange(scales, held.scale);
  const composite = clipComposite(placed);
  // The hold still follows the path, which adds its shift again.
  const shift = followShift(baked, state.paths) ?? { x: 0, y: 0, rotation: 0 };
  return {
    transform: {
      ...held,
      scale,
      x: held.x - shift.x,
      y: held.y - shift.y,
      rotation: normalizeRotation(held.rotation - shift.rotation),
    },
    composite: held.scale < scale ? { ...composite, opacity: 0 } : composite,
  };
}
