/** Finding the picture under a point of the frame, also of a card that turns, tilts or moves in depth. */
import {
  clipPlacement,
  flatPoint,
  through,
  turned,
  type ClipPlacement,
  type ProjectFormat,
} from "@/modules/project";
import type { FramePoint, VisibleLayer } from "../transform.types";

/** Where a point of the clip's flat frame shows on the screen: itself on a flat clip, null behind the viewer. */
export function shownPoint(
  { place }: Pick<VisibleLayer, "place">,
  point: FramePoint,
): FramePoint | null {
  return place ? through(place.toScreen, point) : point;
}

/** Whether a point of the flat frame falls inside a (possibly rotated) placed picture. */
function containsPoint(placement: ClipPlacement, point: FramePoint): boolean {
  // A picture squashed to nothing (Width or Height at 0) can't be clicked.
  if (placement.width === 0 || placement.height === 0) return false;
  // Rotate the point into the picture's own axes.
  const local = turned(point.x - placement.cx, point.y - placement.cy, -placement.rotation);
  return Math.abs(local.x) <= placement.width / 2 && Math.abs(local.y) <= placement.height / 2;
}

/** The first of `layers` (top-most first) whose picture shows at a point of the frame, wherever it is in space. */
export function pickLayer<L extends VisibleLayer>(
  layers: readonly L[],
  format: ProjectFormat,
  point: FramePoint,
): L | undefined {
  return layers.find((layer) => {
    const { source, transform, fit, place } = layer;
    const at = flatPoint(place, point);
    return at !== null && containsPoint(clipPlacement(format, source, transform, fit), at);
  });
}
