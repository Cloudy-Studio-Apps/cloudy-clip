import { clamp } from "@/core";
import type { KeyRef } from "@/modules/animation";
import type { Vec2 } from "@/modules/project";
import { pxToTime } from "@/modules/timeline";
import { keyframeConfig } from "../keyframe.config";
import type { Grip, GripScene } from "../keyframe.grips.types";
import { keyPoint } from "./graph";
import { rowId } from "./picking";
import { graphValue } from "./progress";

/**
 * Where the name of the segment after a key goes, by its top-left corner in px of the plane, for its
 * width: the first place where it takes no press from a spot of `grips`, near the line before farther from it
 * (`tag.gaps`), the middle of the part in view before the rest of it (`tag.places`), and over the line before
 * under it; else the same ones brought inside the graph. Undefined where none is free, where its curve isn't
 * shown or less than `tag.minRoom` of it is, or a height isn't a value.
 */
export function tagPlace(
  scene: GripScene,
  segment: KeyRef,
  tagWidth: number,
  grips: readonly Grip[],
): Vec2 | undefined {
  const { curves, pxPerSecond, scrollLeft, width, height } = scene;
  const { tag, barHeight } = keyframeConfig.graph;
  const curve = curves.find(({ id }) => id === rowId(segment.ownerId, segment.path));
  if (!curve?.view.dragsValue) return undefined;
  const { owner, track, scale } = curve;
  const index = track.keys.findIndex(({ id }) => id === segment.keyId);
  if (index < 0 || index + 1 >= track.keys.length) return undefined;
  const keyX = (i: number) => keyPoint(curve, i, 0, pxPerSecond, scrollLeft).x;
  const left = Math.max(0, keyX(index));
  const right = Math.min(width, keyX(index + 1));
  if (right - left < tag.minRoom) return undefined;

  const along = tag.places.flatMap((share) => {
    const middle = left + share * (right - left);
    const value = graphValue(track, owner.toKeyTime(pxToTime(scrollLeft + middle, pxPerSecond)));
    if (value === undefined) return [];
    const x = clamp(middle - tagWidth / 2, 0, Math.max(0, width - tagWidth));
    return [{ x, line: scale.toY(value) }];
  });
  const places = tag.gaps.flatMap((gap) =>
    along.flatMap(({ x, line }) => [
      { x, y: line - gap },
      { x, y: line + gap - tag.height },
    ]),
  );
  // Under the buttons in the corner, and over the graph's lower edge.
  const inside = (y: number) => clamp(y, barHeight, Math.max(barHeight, height - tag.height));
  const taken = grips.flatMap((grip) =>
    grip.spots(scene).map((spot) => ({ spot, reach: grip.reach })),
  );
  const isFree = ({ x, y }: Vec2) =>
    !taken.some(
      ({ spot, reach }) =>
        spot.x > x - reach &&
        spot.x < x + tagWidth + reach &&
        spot.y > y - reach &&
        spot.y < y + tag.height + reach,
    );
  return [
    ...places.filter(({ y }) => y === inside(y)),
    ...places.map(({ x, y }) => ({ x, y: inside(y) })),
  ].find(isFree);
}
