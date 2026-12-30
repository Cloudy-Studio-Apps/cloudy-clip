// The handles of the selected keys: where they show, and what pulling one or taking one off gives.
import { clamp01, MICROS_PER_SECOND } from "@/core";
import type { KeyRef } from "@/modules/animation";
import type { KeyEase } from "@/modules/project";
import { keyframeConfig } from "../keyframe.config";
import type { EaseChange, ShownCurve } from "../keyframe.graph.types";
import type { GraphEdit, GripMove, GripScene, HandleSpot } from "../keyframe.grips.types";
import type { KeySide, OwnerOf, PickedHandle } from "../keyframe.types";
import { easeEdit } from "./edits";
import { keyPoint, numeric } from "./graph";
import { findKey, refId } from "./picking";
import { isOff, sideHandle, turned, withoutSide, withSide } from "./slopes";

/** The name of a handle's spot: its key and its side. */
export const handleId = ({ key, side }: PickedHandle) => `${refId(key)}|${side}`;

/**
 * The handles of the selected keys on every shown curve, on the plane in px: one on each side of a key
 * where the segment's curve has them. One that ends closer than `graph.stub` to its key, or is off, sits
 * that far from it, along its own direction or else the curve's.
 */
export function handleSpots(scene: GripScene): HandleSpot[] {
  const { curves, selection } = scene;
  return curves.flatMap((curve) =>
    curve.track.keys.flatMap(({ id: keyId }, index) => {
      const ref = { ownerId: curve.owner.id, path: curve.path, keyId };
      if (!selection.has(refId(ref))) return [];
      return (["in", "out"] as const).flatMap((side) => {
        const spot = handleSpot(scene, curve, ref, index, side);
        return spot ? [spot] : [];
      });
    }),
  );
}

function handleSpot(
  { pxPerSecond, scrollLeft }: GripScene,
  curve: ShownCurve,
  ref: KeyRef,
  index: number,
  side: KeySide,
): HandleSpot | undefined {
  const { owner, track, scale } = curve;
  const key = track.keys[index]!;
  const at = sideHandle(owner, track, index, side);
  const anchor = keyPoint(curve, key, pxPerSecond, scrollLeft);
  const value = numeric(key.value);
  if (!at?.handles || !anchor || value === undefined) return undefined;
  const { x, v } = at.handles[side];
  const from = track.keys[at.left]!.t;
  const t = from + x * (track.keys[at.left + 1]!.t - from);
  let dx = (owner.toTimeline(t) / MICROS_PER_SECOND) * pxPerSecond - scrollLeft - anchor.x;
  let dy = scale.toY(value + v) - anchor.y;
  const { stub } = keyframeConfig.graph;
  if (Math.hypot(dx, dy) < stub) {
    if (dx === 0 && dy === 0) {
      const sign = side === "out" ? 1 : -1;
      dx = sign * pxPerSecond;
      dy = sign * (scale.toY(value + at.speed) - anchor.y);
    }
    const grown = stub / Math.hypot(dx, dy);
    dx *= grown;
    dy *= grown;
  }
  return {
    id: handleId({ key: ref, side }),
    x: anchor.x + dx,
    y: anchor.y + dy,
    ref,
    curve,
    index,
    at,
    anchor,
    off: isOff(at),
  };
}

/**
 * What a pull of a handle gives: its segment's curve with the handle under the pointer, in time between
 * the two keys and as high as wanted, and on a smooth key the other side's turned to the same speed.
 */
export function pullHandle(
  { x, y, ref, curve, index, at }: HandleSpot,
  { pxPerSecond, scrollLeft }: GripScene,
  { dx, dy }: GripMove,
): GraphEdit {
  const { owner, track, scale } = curve;
  const keyAt = (i: number) => refId({ ...ref, keyId: track.keys[i]!.id });
  const key = track.keys[index]!;
  const from = track.keys[at.left]!;
  const time = ((x + dx + scrollLeft) / pxPerSecond) * MICROS_PER_SECOND;
  const share = (owner.toKeyTime(time) - from.t) / (track.keys[at.left + 1]!.t - from.t);
  const ease = withSide(at, {
    x: clamp01(share),
    v: scale.toValue(y + dy) - (numeric(key.value) ?? 0),
  });
  const eases = new Map<string, KeyEase>([[keyAt(at.left), ease]]);
  const other = key.smooth && sideHandle(owner, track, index, at.side === "out" ? "in" : "out");
  if (other && other.handles) {
    const keys = track.keys.map((k) => (k === from ? { ...k, ease } : k));
    const pulled = sideHandle(owner, { ...track, keys }, index, at.side)!;
    eases.set(keyAt(other.left), turned(other, pulled.speed));
  }
  return easeEdit(eases);
}

/**
 * The changes that take a picked handle off: its segment's curve without it, and its key no longer smooth.
 * None when it is off already; undefined when it isn't there any more: its key is gone or not
 * selected, or the curve there has no handles.
 */
export function handleRemoval(
  ownerOf: OwnerOf,
  selection: readonly KeyRef[],
  { key: ref, side }: PickedHandle,
): EaseChange[] | undefined {
  const found = findKey(ownerOf, ref);
  if (!found || !selection.some((s) => refId(s) === refId(ref))) return undefined;
  const { owner, track, key } = found;
  const at = sideHandle(owner, track, track.keys.indexOf(key), side);
  if (!at?.handles) return undefined;
  if (isOff(at)) return [];
  const left = { ...ref, keyId: track.keys[at.left]!.id };
  const change: EaseChange = { key: left, ease: withoutSide(at) };
  if (!key.smooth) return [change];
  return side === "out" ? [{ ...change, smooth: false }] : [change, { key: ref, smooth: false }];
}
