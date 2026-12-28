import {
  animatedClip,
  clipEnd,
  clipTransform,
  followShift,
  type Clip,
  type ClipId,
  type ClipTransform,
  type MotionPath,
  type ProjectState,
} from "@/modules/project";
import type { Micros } from "@/core";

/**
 * The clips on a path at a time, each with the transform of its own that shows it where the path changed
 * to `moved` would have it, while the saved one is still what it follows.
 */
export function movedFollowers(
  { clips, paths }: Pick<ProjectState, "clips" | "paths">,
  moved: MotionPath,
  time: Micros,
): { clipId: ClipId; transform: Partial<ClipTransform> }[] {
  const changed = { ...paths, [moved.id]: moved };
  const isThere = (clip: Clip) =>
    clip.follow?.pathId === moved.id && clip.start <= time && time < clipEnd(clip);
  return Object.values(clips)
    .filter(isThere)
    .flatMap((clip) => {
      const now = animatedClip(clip, time);
      const from = followShift(now, paths);
      const to = followShift(now, changed);
      if (!from || !to) return [];
      const { x, y, rotation } = clipTransform(now);
      return {
        clipId: clip.id,
        transform: {
          x: x + to.x - from.x,
          y: y + to.y - from.y,
          rotation: rotation + to.rotation - from.rotation,
        },
      };
    });
}
