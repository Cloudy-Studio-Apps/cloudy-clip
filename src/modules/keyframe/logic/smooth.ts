// Smooth: whether it is on, and turning it on and off.
import type { KeyRef } from "@/modules/animation";
import type { EaseChange } from "../keyframe.graph.types";
import type { OwnerOf } from "../keyframe.types";
import { findKeys } from "./picking";

/** Whether Smooth is on: every selected key (that exists) is smooth. */
export function allSmooth(ownerOf: OwnerOf, selection: readonly KeyRef[]): boolean {
  const found = findKeys(ownerOf, selection);
  return found.length > 0 && found.every(({ key }) => key.smooth);
}

/**
 * The changes for Smooth: `smooth` on the selected keys of tracks with a curve (all but `step`). Turned on,
 * `keyframe.setEase` brings their two sides in line (`alignKeys`).
 */
export const smoothChanges = (
  ownerOf: OwnerOf,
  selection: readonly KeyRef[],
  on: boolean,
): EaseChange[] =>
  findKeys(ownerOf, selection).flatMap(({ ref, track }) =>
    track.blend === "step" ? [] : [{ key: ref, smooth: on }],
  );
