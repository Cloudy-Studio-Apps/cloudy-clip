/** A drag on the screen as a move of a clip, which may be a card in space. */
import {
  distanceAt,
  flatPoint,
  viewerDistance,
  type ProjectFormat,
  type SpacePlace,
} from "@/modules/project";
import type { FramePoint } from "../transform.types";

/** How far a point of the clip's flat frame goes for each px it goes on the screen: 1 on a flat clip. */
export const flatPerPx = (
  format: ProjectFormat,
  place: SpacePlace | undefined,
  at: FramePoint,
): number => (place ? distanceAt(place.toScreen, at) / viewerDistance(format) : 1);

/**
 * How far a clip's `x` and `y` go when the pointer goes from `from` to `to`, so that what was grabbed stays
 * under it: a card far away moves more than the pointer. `place` is the clip's as the drag starts. Zero when
 * the card is seen from its edge.
 */
export function slideDelta(
  format: ProjectFormat,
  place: SpacePlace | undefined,
  from: FramePoint,
  to: FramePoint,
): FramePoint {
  const held = flatPoint(place, from);
  if (!held) return { x: 0, y: 0 };
  const by = flatPerPx(format, place, held);
  return { x: (to.x - from.x) * by, y: (to.y - from.y) * by };
}
