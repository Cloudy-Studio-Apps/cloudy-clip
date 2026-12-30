import type { ScreenBox } from "@/modules/timeline";
import type { Micros } from "@/core";
import type { Keyframe } from "@/modules/project";
import { trackAt, type KeyOwner, type KeyRef } from "@/modules/animation";
import type { FoundKey, KeyBox, OwnerOf } from "../keyframe.types";

/** The keys whose diamond's center lies in the box, each once: a key can have two. */
export function keysInBox(boxes: readonly KeyBox[], box: ScreenBox): KeyRef[] {
  const found = boxes.flatMap(({ ref, box: b }) => {
    const x = (b.left + b.right) / 2;
    const y = (b.top + b.bottom) / 2;
    const inside = x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
    return inside ? [[refId(ref), ref] as const] : [];
  });
  return [...new Map(found).values()];
}

/** Every key of an owner at a timeline time: what its summary diamond stands for. */
export function keysAtTime(owner: KeyOwner, time: Micros): KeyRef[] {
  return Object.entries(owner.animation).flatMap(([path, track]) =>
    track.keys
      .filter((key) => owner.toTimeline(key.t) === time)
      .map((key) => ({ ownerId: owner.id, path, keyId: key.id })),
  );
}

/** The key a reference names, with its owner and track; undefined when any of them is gone. */
export function findKey(ownerOf: OwnerOf, ref: KeyRef): FoundKey | undefined {
  const owner = ownerOf(ref.ownerId);
  const track = owner && trackAt(owner, ref.path);
  const key = track?.keys.find((k) => k.id === ref.keyId);
  return owner && track && key ? { ref, owner, track, key } : undefined;
}

/** `findKey` over many, in order, without the gone ones; each track is looked through once. */
export function findKeys(ownerOf: OwnerOf, refs: readonly KeyRef[]): FoundKey[] {
  const tracks = new Map<
    string,
    (Omit<FoundKey, "ref" | "key"> & { keys: Map<string, Keyframe> }) | undefined
  >();
  return refs.flatMap((ref) => {
    const id = rowId(ref.ownerId, ref.path);
    if (!tracks.has(id)) {
      const owner = ownerOf(ref.ownerId);
      const track = owner && trackAt(owner, ref.path);
      tracks.set(
        id,
        owner && track
          ? { owner, track, keys: new Map(track.keys.map((k) => [k.id, k])) }
          : undefined,
      );
    }
    const found = tracks.get(id);
    const key = found?.keys.get(ref.keyId);
    return found && key ? { ref, owner: found.owner, track: found.track, key } : [];
  });
}

/** The identity of a key in `data-key-ref` and in sets. */
export function refId(ref: KeyRef): string {
  return `${ref.ownerId}|${ref.path}|${ref.keyId}`;
}

/** The name of a row: a field of an owner, as `view.pinned` and `view.primary` keep it. */
export function rowId(ownerId: string, path: string): string {
  return `${ownerId}:${path}`;
}

/** The row every one of these keys is on; undefined with none, or with keys of several rows. */
export function soleRow(refs: readonly KeyRef[]): string | undefined {
  const rows = new Set(refs.map(({ ownerId, path }) => rowId(ownerId, path)));
  return rows.size === 1 ? [...rows][0] : undefined;
}

/**
 * What the view takes to select these keys in Curves: with all of them on one row, that row is the primary
 * one too, so an undo that brings another row back can't take their curve out of sight.
 */
export function shownSelection(selection: KeyRef[]): { selection: KeyRef[]; primary?: string } {
  const primary = soleRow(selection);
  return { selection, ...(primary !== undefined && { primary }) };
}

/** The key a `data-key-ref` names. */
export function parseRef(id: string): KeyRef | undefined {
  const [ownerId, path, keyId] = id.split("|");
  return ownerId && path && keyId ? { ownerId, path, keyId } : undefined;
}

/** Whether all of these are in a selection. */
export const hasAll = (selection: readonly KeyRef[], refs: readonly KeyRef[]): boolean =>
  refs.every((ref) => selection.some((s) => refId(s) === refId(ref)));

/** A selection with these added, each once. */
export const added = (selection: readonly KeyRef[], refs: readonly KeyRef[]): KeyRef[] => [
  ...selection,
  ...refs.filter((ref) => !hasAll(selection, [ref])),
];

/** Toggles refs in a selection: all in, they come out; otherwise they are added. */
export function toggled(selection: readonly KeyRef[], refs: readonly KeyRef[]): KeyRef[] {
  const ids = new Set(refs.map(refId));
  return hasAll(selection, refs)
    ? selection.filter((s) => !ids.has(refId(s)))
    : added(selection, refs);
}
