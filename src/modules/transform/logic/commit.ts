import { IDENTITY_TRANSFORM, normalizeRotation, type ClipTransform } from "@/modules/project";
import type { CanvasShift, TransformField } from "../transform.types";
import { clampScale } from "./gestures";

/** Every field of a clip's transform, in the identity's order. */
export const TRANSFORM_KEYS = Object.keys(IDENTITY_TRANSFORM) as TransformField[];

/**
 * What a canvas gesture commits: the fields that changed from `start` to `current` and that the
 * clip's element supports (`fields`), or null when there are none.
 */
export function transformPatch(
  start: ClipTransform,
  current: ClipTransform,
  fields: ReadonlySet<string>,
): Partial<ClipTransform> | null {
  const patch: Partial<ClipTransform> = {};
  for (const key of TRANSFORM_KEYS) {
    if (fields.has(key) && current[key] !== start[key]) patch[key] = current[key];
  }
  return Object.keys(patch).length > 0 ? patch : null;
}

/**
 * A transform as drawn back in the clip's own terms: what its path and its motion add (`shift`, and
 * `about`) taken off, since the clip stores its offset from the path and its place at rest.
 */
export function unshift(transform: ClipTransform, shift: CanvasShift | undefined): ClipTransform {
  if (!shift) return transform;
  return {
    ...transform,
    x: transform.x - shift.x,
    y: transform.y - shift.y,
    // Within one turn: a spinning loop can be whole turns away.
    rotation: normalizeRotation(transform.rotation - shift.rotation),
    // Dividing can end a hair past the limit, which the command would refuse.
    scale: shift.scale === 1 ? transform.scale : clampScale(transform.scale / shift.scale),
    about: undefined,
  };
}
