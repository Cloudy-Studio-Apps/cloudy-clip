import { MICROS_PER_SECOND, type Micros } from "@/core";
import type { KeyRef } from "@/modules/animation";
import { nearestFrame } from "@/modules/project";
import { timelineConfig } from "@/modules/timeline";
import type { OwnerOf } from "../keyframe.types";
import { refId } from "./picking";
import { ownerEnd } from "./range";

/**
 * Where a move of keys by `delta` lands once it snaps: the delta that brings a moving key onto the
 * closest target within `timelineConfig.snap.px`, else one that puts the first moving key on a whole frame.
 * Times are timeline times. The result is not clamped; the caller clamps it again. With `copies`, no
 * target holds them where they are: that is on top of their own keys.
 */
export function snapMove(
  delta: Micros,
  moving: readonly Micros[],
  targets: readonly Micros[],
  pxPerSecond: number,
  fps: number,
  copies = false,
): Micros {
  const reach = (timelineConfig.snap.px / pxPerSecond) * MICROS_PER_SECOND;
  let best: Micros | undefined;
  let nearest = Infinity;
  for (const time of moving) {
    for (const target of targets) {
      const wanted = target - time;
      if (copies && wanted === 0) continue;
      const off = Math.abs(wanted - delta);
      if (off <= reach && off < nearest) {
        nearest = off;
        best = wanted;
      }
    }
  }
  if (best !== undefined) return best;
  const first = moving[0];
  if (first === undefined || fps <= 0) return delta;
  return nearestFrame(first + delta, fps) - first;
}

/**
 * What dragged keys snap to: the playhead and the keys of their owners that aren't being dragged
 * (all of them for `copies`, which leave theirs behind), plus the ends of the owners that are clips.
 * Timeline times.
 */
export function snapTargets(
  ownerOf: OwnerOf,
  dragged: readonly KeyRef[],
  playhead: Micros,
  copies = false,
): Micros[] {
  const moving = new Set(copies ? [] : dragged.map(refId));
  const targets = new Set<Micros>([playhead]);
  for (const ownerId of new Set(dragged.map((ref) => ref.ownerId))) {
    const owner = ownerOf(ownerId);
    if (!owner) continue;
    if (owner.kind === "clip") {
      targets.add(owner.start);
      targets.add(ownerEnd(owner));
    }
    for (const [path, track] of Object.entries(owner.animation)) {
      for (const key of track.keys) {
        if (!moving.has(refId({ ownerId, path, keyId: key.id }))) {
          targets.add(owner.toTimeline(key.t));
        }
      }
    }
  }
  return [...targets];
}
