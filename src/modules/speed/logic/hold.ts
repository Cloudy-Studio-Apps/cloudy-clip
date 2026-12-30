import type { Micros } from "@/core";
import {
  animatedClip,
  clipComposite,
  clipTransform,
  followShift,
  formatOf,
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
 * proportions count); unknown, one that fills the frame is assumed.
 */
export function heldPlace(
  state: ProjectState,
  clip: Clip,
  time: Micros,
  picture: PictureSize | undefined,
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
  // The hold still follows the path, which adds its shift again.
  const shift = followShift(baked, state.paths) ?? { x: 0, y: 0, rotation: 0 };
  return {
    transform: {
      ...held,
      x: held.x - shift.x,
      y: held.y - shift.y,
      rotation: normalizeRotation(held.rotation - shift.rotation),
    },
    composite: clipComposite(placed),
  };
}
