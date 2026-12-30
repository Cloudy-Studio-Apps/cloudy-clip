// Smooth: the handles on both sides of a key kept in line.
import type { KeyOwner, KeyRef } from "@/modules/animation";
import { bends, easeOfHandles, projectConfig, type KeyTrack } from "@/modules/project";
import type { EaseChange } from "../keyframe.graph.types";
import type { KeySide, OwnerOf } from "../keyframe.types";
import { gatherChanges } from "./edits";
import { findKeys } from "./picking";
import { inLine, sideHandle } from "./slopes";

/** Whether Smooth is on: every selected key (that exists) is smooth. */
export function allSmooth(ownerOf: OwnerOf, selection: readonly KeyRef[]): boolean {
  const found = findKeys(ownerOf, selection);
  return found.length > 0 && found.every(({ key }) => key.smooth);
}

/**
 * The changes for Smooth. Turning it on sets `smooth` on the selected keys of tracks
 * with a curve (all but `step`) and turns their linear segments on both sides into the bezier that
 * moves the same, so each side has a handle. Turning it off only clears `smooth`.
 */
export function smoothChanges(
  ownerOf: OwnerOf,
  selection: readonly KeyRef[],
  on: boolean,
): EaseChange[] {
  const even = easeOfHandles(projectConfig.ease.evenHandles, 1);
  return gatherChanges((edit) => {
    for (const { ref, track, key } of findKeys(ownerOf, selection)) {
      if (track.blend === "step") continue;
      edit(ref).smooth = on;
      if (!on) continue;
      const i = track.keys.indexOf(key);
      const before = track.keys[i - 1];
      if (track.keys[i + 1] && !bends(key)) edit(ref).ease = even;
      if (before && !bends(before)) edit({ ...ref, keyId: before.id }).ease = even;
    }
  });
}

/**
 * `next`, what an edit makes of `track` (other times, values, curves or keys), without `smooth` on the keys
 * it leaves with their handles out of line. A key whose two sides move as before keeps it, and so do the
 * first and last key, which have one side, and the keys with an id in `named`.
 */
export function settleSmooth(
  owner: KeyOwner,
  track: KeyTrack,
  next: KeyTrack,
  named: ReadonlySet<string> = new Set(),
): KeyTrack {
  const kept = (was: number, i: number, side: KeySide) =>
    sideHandle(owner, track, was, side)?.speed === sideHandle(owner, next, i, side)?.speed;
  const keys = next.keys.map((key, i) => {
    const { smooth, ...rest } = key;
    const inside = i > 0 && i < next.keys.length - 1;
    if (!smooth || !inside || named.has(key.id) || inLine(owner, next, i)) return key;
    const was = track.keys.findIndex(({ id }) => id === key.id);
    return kept(was, i, "in") && kept(was, i, "out") ? key : rest;
  });
  return { ...next, keys };
}
