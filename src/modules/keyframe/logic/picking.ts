import type { ScreenBox } from "@/modules/timeline";
import type { Micros } from "@/core";
import { trackAt, type KeyOwner, type KeyRef } from "@/modules/animation";
import type { FoundKey, KeyBox, OwnerOf } from "../keyframe.types";

/** The keys whose diamond's center lies in the box. */
export function keysInBox(boxes: readonly KeyBox[], box: ScreenBox): KeyRef[] {
  return boxes.flatMap(({ ref, box: b }) => {
    const x = (b.left + b.right) / 2;
    const y = (b.top + b.bottom) / 2;
    return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom ? [ref] : [];
  });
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
  return owner && track && key ? { owner, track, key } : undefined;
}

/** The identity of a key in `data-key-ref` and in sets. */
export function refId(ref: KeyRef): string {
  return `${ref.ownerId}|${ref.path}|${ref.keyId}`;
}

/** The key a `data-key-ref` names. */
export function parseRef(id: string): KeyRef | undefined {
  const [ownerId, path, keyId] = id.split("|");
  return ownerId && path && keyId ? { ownerId, path, keyId } : undefined;
}

/** Toggles refs in a selection: all in, they come out; otherwise they are added. */
export function toggled(selection: readonly KeyRef[], refs: readonly KeyRef[]): KeyRef[] {
  const ids = new Set(refs.map(refId));
  const all = refs.every((r) => selection.some((s) => refId(s) === refId(r)));
  return all
    ? selection.filter((s) => !ids.has(refId(s)))
    : [...selection, ...refs.filter((r) => !selection.some((s) => refId(s) === refId(r)))];
}
