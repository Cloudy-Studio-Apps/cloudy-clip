import { normalizeRotation, type ClipPlacement, type ClipTransform } from "@/modules/project";
import type { FramePoint } from "../transform.types";
import { transformConfig } from "../transform.config";

/**
 * Moves by a frame-pixel delta; an axis within `snap` px of the frame's center snaps to it. What snaps is
 * where the clip will rest: `still` is `start` without what its motion adds.
 */
export function moveTransform(
  start: ClipTransform,
  delta: FramePoint,
  snap: number,
  still = start,
): { transform: ClipTransform; snappedX: boolean; snappedY: boolean } {
  const snappedX = Math.abs(still.x + delta.x) <= snap;
  const snappedY = Math.abs(still.y + delta.y) <= snap;
  return {
    transform: {
      ...start,
      x: start.x + (snappedX ? -still.x : delta.x),
      y: start.y + (snappedY ? -still.y : delta.y),
    },
    snappedX,
    snappedY,
  };
}

const clamp = (value: number, limit: number) => Math.min(limit, Math.max(-limit, value));

/** Brings a clip's own scale into what the property takes. */
export const clampScale = (scale: number): number =>
  Math.min(transformConfig.scale.max, Math.max(transformConfig.scale.min, scale));

/**
 * Scales about the pivot (`center`), by how much further from it the pointer is than at the start.
 * `by` is the part of the scale that isn't the clip's own (its motion's), which the limits leave out.
 */
export function scaleTransform(
  start: ClipTransform,
  center: FramePoint,
  from: FramePoint,
  to: FramePoint,
  by = 1,
): ClipTransform {
  const before = Math.hypot(from.x - center.x, from.y - center.y);
  if (before === 0) return start;
  const after = Math.hypot(to.x - center.x, to.y - center.y);
  return { ...start, scale: clampScale((start.scale * after) / before / by) * by };
}

/**
 * Rotates about the pivot (`center`) by the angle the pointer swept; `step` snaps (Shift) the angle it
 * will rest at (`still`, as for a move).
 */
export function rotateTransform(
  start: ClipTransform,
  center: FramePoint,
  from: FramePoint,
  to: FramePoint,
  step = 0,
  still = start,
): ClipTransform {
  const angle = (p: FramePoint) => (Math.atan2(p.y - center.y, p.x - center.x) * 180) / Math.PI;
  let rotation = normalizeRotation(still.rotation + angle(to) - angle(from));
  if (step > 0) rotation = normalizeRotation(Math.round(rotation / step) * step);
  return { ...start, rotation: rotation + (start.rotation - still.rotation) };
}

/**
 * Stretches one axis about the pivot, by how much further from it along the picture's own axis
 * the pointer is than at the start. Passing the pivot flips the sign (a flip), as in After Effects.
 */
export function stretchTransform(
  start: ClipTransform,
  pivot: FramePoint,
  axis: "x" | "y",
  from: FramePoint,
  to: FramePoint,
): ClipTransform {
  const turn = ((start.rotation + (start.about?.rotation ?? 0)) * Math.PI) / 180;
  const along =
    axis === "x"
      ? { x: Math.cos(turn), y: Math.sin(turn) }
      : { x: -Math.sin(turn), y: Math.cos(turn) };
  const reach = (p: FramePoint) => (p.x - pivot.x) * along.x + (p.y - pivot.y) * along.y;
  const before = reach(from);
  if (Math.abs(before) < transformConfig.stretch.deadZone) return start;
  const field = axis === "x" ? "scaleX" : "scaleY";
  return {
    ...start,
    [field]: clamp((start[field] * reach(to)) / before, transformConfig.stretch.max),
  };
}

/**
 * Moves the pivot by a frame-pixel delta while the picture stays put: the pivot's position (`x`,
 * `y`) follows the pointer, and its place in the picture moves the other way in the picture's own
 * (rotated, mirrored) axes. `placement` is that of the picture to keep in place: without what its motion
 * adds, or the clip would come to rest somewhere else. A picture squashed to nothing keeps its pivot.
 */
export function pivotTransform(
  start: ClipTransform,
  placement: ClipPlacement,
  delta: FramePoint,
): ClipTransform {
  if (placement.width === 0 || placement.height === 0) return start;
  const turn = (placement.rotation * Math.PI) / 180;
  const localX = delta.x * Math.cos(turn) + delta.y * Math.sin(turn);
  const localY = -delta.x * Math.sin(turn) + delta.y * Math.cos(turn);
  const pivotX = start.pivotX + localX / (placement.width * (placement.flipX ? -1 : 1));
  const pivotY = start.pivotY + localY / (placement.height * (placement.flipY ? -1 : 1));
  return {
    ...start,
    x: start.x + delta.x,
    y: start.y + delta.y,
    pivotX: clamp(pivotX, transformConfig.pivot.max),
    pivotY: clamp(pivotY, transformConfig.pivot.max),
  };
}
