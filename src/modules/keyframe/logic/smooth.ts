// Smooth: the handles on both sides of a key kept in line.
import type { KeyOwner, KeyRef } from "@/modules/animation";
import { bends, easeOfHandles, projectConfig, type KeyTrack } from "@/modules/project";
import type { EaseChange } from "../keyframe.graph.types";
import type { KeySide, OwnerOf } from "../keyframe.types";
import { findKeys, refId } from "./picking";
import { inLine, sideHandle } from "./slopes";

/** Whether Smooth is on: every selected key (that exists) is smooth. */
export function allSmooth(ownerOf: OwnerOf, selection: readonly KeyRef[]): boolean {
  const found = findKeys(ownerOf, selection);
  return found.length > 0 && found.every(({ key }) => key.smooth);
}

/**
 * The changes for Smooth. Turning it on sets `smooth` on the selected keys of tracks
 * with a curve (all but `step`) and turns their linear segments on both sides into the bezier that moves the same, so
 * each side has a handle. Turning it off only clears `smooth`.
 */
export function smoothChanges(
  ownerOf: OwnerOf,
  selection: readonly KeyRef[],
  on: boolean,
): EaseChange[] {
  const even = easeOfHandles(projectConfig.ease.evenHandles, 1);
  const changes = new Map<string, EaseChange>();
  const edit = (ref: KeyRef): EaseChange => {
    const id = refId(ref);
    const found = changes.get(id) ?? { key: ref };
    changes.set(id, found);
    return found;
  };
  for (const { ref, track, key } of findKeys(ownerOf, selection)) {
    if (track.blend === "step") continue;
    edit(ref).smooth = on;
    if (!on) continue;
    const i = track.keys.indexOf(key);
    const before = track.keys[i - 1];
    if (track.keys[i + 1] && !bends(key)) edit(ref).ease = even;
    if (before && !bends(before)) {
      edit({ ownerId: ref.ownerId, path: ref.path, keyId: before.id }).ease = even;
    }
  }
  return [...changes.values()];
}

/**
 * `next`, the same keys as `track` with other curves, without `smooth` on those whose handles the change
 * took out of line. A key whose two sides move as before keeps it, and so do the first and last key,
 * which have one side, and the keys with an id in `named`.
 */
export function settleSmooth(
  owner: KeyOwner,
  track: KeyTrack,
  next: KeyTrack,
  named: ReadonlySet<string> = new Set(),
): KeyTrack {
  const kept = (i: number, side: KeySide) =>
    sideHandle(owner, track, i, side)?.speed === sideHandle(owner, next, i, side)?.speed;
  const keys = next.keys.map((key, i) => {
    const { smooth, ...rest } = key;
    const inside = i > 0 && i < next.keys.length - 1;
    if (!smooth || !inside || named.has(key.id) || inLine(owner, next, i)) return key;
    return kept(i, "in") && kept(i, "out") ? key : rest;
  });
  return { ...next, keys };
}
