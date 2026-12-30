import { trackAt, type KeyRef } from "@/modules/animation";
import type { KeyTrack } from "@/modules/project";
import type { OwnerOf } from "../keyframe.types";
import { refId, rowId } from "./picking";

/**
 * On one track, the ids of the left keys of the segments the picked keys mean, in the track's order:
 * those between picked neighbors, and after a picked key on its own. The last key on its own means
 * the segment before it only when no other key of the track is picked. A `step` track has none.
 */
export function pickedSegments(track: KeyTrack, picked: ReadonlySet<string>): string[] {
  if (track.blend === "step") return [];
  const on = track.keys.map((key) => picked.has(key.id));
  const only = on.filter(Boolean).length === 1;
  return track.keys.slice(0, -1).flatMap((key, i) => {
    const between = on[i] && on[i + 1];
    const after = on[i] && !on[i - 1] && !on[i + 1];
    const beforeLast = only && i + 2 === on.length && on[i + 1];
    return between || after || beforeLast ? [key.id] : [];
  });
}

/** `pickedSegments` on one row, from the `refId`s of a whole selection. */
export function rowSegments(
  { ownerId, path }: Omit<KeyRef, "keyId">,
  track: KeyTrack,
  selected: ReadonlySet<string>,
): ReadonlySet<string> {
  const picked = track.keys.filter(({ id }) => selected.has(refId({ ownerId, path, keyId: id })));
  return new Set(pickedSegments(track, new Set(picked.map(({ id }) => id))));
}

/** The keys `pick` names on each row of a selection, given the row's track and its picked keys. */
function onEachRow(
  ownerOf: OwnerOf,
  selection: readonly KeyRef[],
  pick: (track: KeyTrack, picked: ReadonlySet<string>) => string[],
): KeyRef[] {
  const rows = new Map<string, { ref: KeyRef; picked: Set<string> }>();
  for (const ref of selection) {
    const id = rowId(ref.ownerId, ref.path);
    const row = rows.get(id) ?? { ref, picked: new Set<string>() };
    rows.set(id, row);
    row.picked.add(ref.keyId);
  }
  return [...rows.values()].flatMap(({ ref: { ownerId, path }, picked }) => {
    const owner = ownerOf(ownerId);
    const track = owner && trackAt(owner, path);
    return track ? pick(track, picked).map((keyId) => ({ ownerId, path, keyId })) : [];
  });
}

/** `pickedSegments` over a selection, each row on its own, as references to those left keys. */
export const selectedSegments = (ownerOf: OwnerOf, selection: readonly KeyRef[]): KeyRef[] =>
  onEachRow(ownerOf, selection, pickedSegments);

/**
 * The keys a preset is given to: those of `selectedSegments`, and each picked key that is the last
 * of its row. No segment shows its own curve, but a key added after it goes on with it.
 */
export const selectedCurves = (ownerOf: OwnerOf, selection: readonly KeyRef[]): KeyRef[] =>
  onEachRow(ownerOf, selection, (track, picked) => {
    const segments = pickedSegments(track, picked);
    const last = track.keys.at(-1)!.id;
    return segments.length > 0 && picked.has(last) ? [...segments, last] : segments;
  });
