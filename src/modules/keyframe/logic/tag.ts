import { clamp } from "@/core";
import type { KeyRef } from "@/modules/animation";
import type { Vec2 } from "@/modules/project";
import { pxToTime } from "@/modules/timeline";
import { keyframeConfig } from "../keyframe.config";
import type { GripScene } from "../keyframe.grips.types";
import { keyPoint } from "./graph";
import { rowId } from "./picking";
import { graphValue } from "./progress";

/**
 * Where the name of the segment after a key goes, by its top-left corner in px of the plane, for its
 * width: over the line, in the middle of the part in view, or under it with no room over it. Undefined
 * where its curve isn't shown, less than `tag.minRoom` of it is, or a height isn't a value.
 */
export function tagPlace(scene: GripScene, segment: KeyRef, tagWidth: number): Vec2 | undefined {
  const { curves, pxPerSecond, scrollLeft, width, height } = scene;
  const { tag, padding } = keyframeConfig.graph;
  const curve = curves.find(({ id }) => id === rowId(segment.ownerId, segment.path));
  if (!curve?.view.dragsValue) return undefined;
  const { owner, track, scale } = curve;
  const index = track.keys.findIndex(({ id }) => id === segment.keyId);
  if (index < 0 || index + 1 >= track.keys.length) return undefined;
  const keyX = (i: number) => keyPoint(curve, i, 0, pxPerSecond, scrollLeft).x;
  const left = Math.max(0, keyX(index));
  const right = Math.min(width, keyX(index + 1));
  if (right - left < tag.minRoom) return undefined;
  const middle = (left + right) / 2;
  const value = graphValue(track, owner.toKeyTime(pxToTime(scrollLeft + middle, pxPerSecond)));
  if (value === undefined) return undefined;
  const line = scale.toY(value);
  const over = line - tag.gap;
  const top = over >= padding.top ? over : line + tag.gap - tag.height;
  return {
    x: clamp(middle - tagWidth / 2, 0, Math.max(0, width - tagWidth)),
    y: clamp(top, 0, Math.max(0, height - tag.height)),
  };
}
