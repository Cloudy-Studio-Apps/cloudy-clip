import {
  IDENTITY_TRANSFORM,
  projectConfig,
  segmentAt,
  segmentCount,
  type ClipPlacement,
  type PathPoint,
  type PathWarp,
  type ProjectFormat,
  type Vec2,
} from "@/modules/project";
import { rotateTransform, scaleTransform, stretchTransform } from "@/modules/transform";
import { pathConfig } from "../path.config";
import type { BoxGrip, LineBounds } from "../path.types";

/** A warp that changes nothing. */
export const STILL: PathWarp = {
  anchor: { x: 0, y: 0 },
  scaleX: 1,
  scaleY: 1,
  rotation: 0,
  dx: 0,
  dy: 0,
};

/** How far a path's line goes to each side: the curve itself, not its handles. */
export function lineBounds(points: readonly PathPoint[], closed: boolean): LineBounds {
  const steps = projectConfig.path.lengthSteps;
  const count = segmentCount(points, closed);
  const line = Array.from({ length: count * steps + 1 }, (_, i) => {
    const segment = Math.min(Math.floor(i / steps), count - 1);
    return segmentAt(points, segment, i / steps - segment);
  });
  const xs = line.map(({ x }) => x);
  const ys = line.map(({ y }) => y);
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  };
}

/** The box around a path, with room to press its handles, placed as a picture is. */
export function boxPlacement(
  points: readonly PathPoint[],
  closed: boolean,
  format: ProjectFormat,
): ClipPlacement {
  const { left, right, top, bottom } = lineBounds(points, closed);
  const { padding } = pathConfig.box;
  return {
    cx: (format.width + left + right) / 2,
    cy: (format.height + top + bottom) / 2,
    width: right - left + 2 * padding,
    height: bottom - top + 2 * padding,
    rotation: 0,
    flipX: false,
    flipY: false,
  };
}

/**
 * What a drag of the box does to its path, from where the pointer pressed to where it is: a corner
 * scales both ways alike about the opposite one, a side stretches about the opposite side (nothing
 * when the path has no size that way), `rotate` turns about the middle, in steps of `step` degrees if
 * given, and `move` moves.
 */
export function boxWarp(
  { left, right, top, bottom }: LineBounds,
  grip: BoxGrip,
  from: Vec2,
  to: Vec2,
  step: number,
): PathWarp {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (grip === "move") return { ...STILL, dx, dy };
  if (grip === "rotate") {
    const anchor = { x: (left + right) / 2, y: (top + bottom) / 2 };
    const { rotation } = rotateTransform(IDENTITY_TRANSFORM, anchor, from, to, step);
    return { ...STILL, anchor, rotation };
  }
  const [heldX, farX] = grip.includes("l") ? [left, right] : [right, left];
  const [heldY, farY] = grip.includes("t") ? [top, bottom] : [bottom, top];
  // The box stands off its path, so the path's own corner goes as far as the pointer.
  const held = { x: heldX, y: heldY };
  const now = { x: heldX + dx, y: heldY + dy };
  const anchor = { x: farX, y: farY };
  const atLeast = (scale: number) => Math.max(pathConfig.box.leastScale, scale);
  if (grip.length > 1) {
    const scale = atLeast(scaleTransform(IDENTITY_TRANSFORM, anchor, held, now).scale);
    return { ...STILL, anchor, scaleX: scale, scaleY: scale };
  }
  const axis = grip === "l" || grip === "r" ? "x" : "y";
  const { scaleX, scaleY } = stretchTransform(IDENTITY_TRANSFORM, anchor, axis, held, now);
  return { ...STILL, anchor, scaleX: atLeast(scaleX), scaleY: atLeast(scaleY) };
}
