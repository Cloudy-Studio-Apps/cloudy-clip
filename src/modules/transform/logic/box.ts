/** Where the parts of the box around a picture show in the frame, also around a card in space. */
import {
  flatPoint,
  turned,
  type ClipPlacement,
  type ProjectFormat,
  type SpacePlace,
} from "@/modules/project";
import type { BoxPoints, BoxSide, FramePoint } from "../transform.types";
import { shownPoint } from "./picking";

/** Each part's place on the picture, in halves of its size from its center. */
const PARTS: Record<keyof BoxPoints, readonly [number, number]> = {
  lt: [-1, -1],
  t: [0, -1],
  rt: [1, -1],
  l: [-1, 0],
  center: [0, 0],
  r: [1, 0],
  lb: [-1, 1],
  b: [0, 1],
  rb: [1, 1],
};

/** The corners a side goes between, clockwise. */
const ENDS = { t: ["lt", "rt"], r: ["rt", "rb"], b: ["rb", "lb"], l: ["lb", "lt"] } as const;

/** Whether a card turns or tilts: one that only moves in depth is as far away all over. */
export const isLeaning = (place: SpacePlace | undefined): boolean =>
  place !== undefined && (place.toScreen[6] !== 0 || place.toScreen[7] !== 0);

/** A point of the picture, `x` and `y` in fractions of its size from its center, in % of the frame. */
export function pointOnBox(
  placement: ClipPlacement,
  format: ProjectFormat,
  place: SpacePlace | undefined,
  x: number,
  y: number,
): FramePoint | null {
  const { cx, cy, width, height, rotation } = placement;
  const from = turned(x * width, y * height, rotation);
  const at = shownPoint({ place }, { x: cx + from.x, y: cy + from.y });
  return at && { x: (at.x / format.width) * 100, y: (at.y / format.height) * 100 };
}

/** The box's corners, the middles of its sides and its center, in % of the frame. One behind the viewer is null. */
export function boxPoints(
  placement: ClipPlacement,
  format: ProjectFormat,
  place?: SpacePlace,
): BoxPoints {
  const points = Object.entries(PARTS).map(([part, [x, y]]) => [
    part,
    pointOnBox(placement, format, place, x / 2, y / 2),
  ]);
  return Object.fromEntries(points) as BoxPoints;
}

/**
 * Where a press on the rotate handle takes hold of the picture, on the screen: where it was, or at the middle
 * of the top side when the handle, outside the box, is past the horizon of a card that leans a lot.
 */
export function rotateGrip(
  placement: ClipPlacement,
  format: ProjectFormat,
  place: SpacePlace | undefined,
  from: FramePoint,
): FramePoint {
  if (flatPoint(place, from)) return from;
  const { t } = boxPoints(placement, format, place);
  return t ? { x: (t.x / 100) * format.width, y: (t.y / 100) * format.height } : from;
}

/**
 * Which way is out of the box at the middle of a side, on the screen: away from the center, as a vector of
 * length 1. On a picture squashed flat, square to the side. Null when that can't be told.
 */
export function outwards(
  points: BoxPoints,
  side: keyof typeof ENDS & BoxSide,
  { width, height }: ProjectFormat,
): FramePoint | null {
  const between = (from: FramePoint | null, to: FramePoint | null) =>
    from && to && { x: (to.x - from.x) * width, y: (to.y - from.y) * height };
  const [first, last] = ENDS[side];
  const along = between(points[first], points[last]);
  const ways = [between(points.center, points[side]), along && { x: along.y, y: -along.x }];
  for (const way of ways) {
    const length = way ? Math.hypot(way.x, way.y) : 0;
    if (way && length > 0) return { x: way.x / length, y: way.y / length };
  }
  return null;
}
