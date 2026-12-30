// The handles of the selected keys: where they show, and what pulling one or taking one off gives.
import { clamp01, MICROS_PER_SECOND, type Micros } from "@/core";
import type { KeyOwner, KeyRef } from "@/modules/animation";
import type { KeyEase, KeyTrack } from "@/modules/project";
import { keyframeConfig } from "../keyframe.config";
import type { EaseChange, ShownCurve } from "../keyframe.graph.types";
import type { GraphEdit, GripMove, GripScene, HandleSpot } from "../keyframe.grips.types";
import type { KeySide, OwnerOf, PickedHandle } from "../keyframe.types";
import { easeEdit } from "./edits";
import { curveRef, keyPoint } from "./graph";
import { findKey, refId } from "./picking";
import { graphNumber } from "./progress";
import { turned, withSide } from "./shaping";
import { isOff, otherSide, sideHandle, signOf } from "./slopes";
import { SIDE_SWITCHES, switched } from "./switches";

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
    curve.track.keys.flatMap((_key, index) => {
      const ref = curveRef(curve, index);
      if (!selection.has(refId(ref))) return [];
      return (["in", "out"] as const).flatMap((side) => {
        const spot = handleSpot(scene, curve, ref, index, side);
        return spot ? [spot] : [];
      });
    }),
  );
}

/** The timeline time a share `x` into the segment after the key at `left`, where a handle ends. */
export function handleTime(owner: KeyOwner, track: KeyTrack, left: number, x: number): Micros {
  const from = track.keys[left]!.t;
  return owner.toTimeline(from + x * (track.keys[left + 1]!.t - from));
}

/**
 * How far into the segment after the key at `left` a timeline time is, 0 to 1: `handleTime` the
 * other way.
 */
export function shareAt(owner: KeyOwner, track: KeyTrack, left: number, time: Micros): number {
  const from = track.keys[left]!.t;
  return clamp01((owner.toKeyTime(time) - from) / (track.keys[left + 1]!.t - from));
}

function handleSpot(
  { pxPerSecond, scrollLeft }: GripScene,
  curve: ShownCurve,
  ref: KeyRef,
  index: number,
  side: KeySide,
): HandleSpot | undefined {
  const { owner, track, scale, view } = curve;
  const at = sideHandle(owner, track, index, side);
  if (!at?.handles) return undefined;
  const heights = view.heights(curve, index);
  // The key's height on this side.
  const height = (side === "in" ? heights[0] : heights.at(-1))!;
  const anchor = keyPoint(curve, index, height, pxPerSecond, scrollLeft);
  const time = handleTime(owner, track, at.left, at.handles[side].x);
  let dx = (time / MICROS_PER_SECOND) * pxPerSecond - scrollLeft - anchor.x;
  let dy = scale.toY(view.handleAt(at, graphNumber(track, index))) - anchor.y;
  const { stub } = keyframeConfig.graph;
  if (Math.hypot(dx, dy) < stub) {
    if (dx === 0 && dy === 0) {
      dx = signOf(side) * pxPerSecond;
      dy = signOf(side) * (scale.toY(height + view.slope(at)) - anchor.y);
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
 * the two keys and as high as wanted (a value or a speed, as its view says), and on a smooth key the
 * other side's turned to the same speed.
 */
export function pullHandle(
  { x, y, ref, curve, index, at }: HandleSpot,
  { pxPerSecond, scrollLeft }: GripScene,
  { dx, dy }: GripMove,
): GraphEdit {
  const { owner, track, scale, view } = curve;
  const keyAt = (i: number) => refId({ ...ref, keyId: track.keys[i]!.id });
  const key = track.keys[index]!;
  const from = track.keys[at.left]!;
  const time = ((x + dx + scrollLeft) / pxPerSecond) * MICROS_PER_SECOND;
  const share = shareAt(owner, track, at.left, time);
  const reach = at.side === "out" ? share : 1 - share;
  const height = scale.toValue(y + dy);
  const ease = withSide(at, view.pulled(at, reach, height, graphNumber(track, index)));
  const eases = new Map<string, KeyEase>([[keyAt(at.left), ease]]);
  const other = key.smooth && sideHandle(owner, track, index, otherSide(at.side));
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
  return isOff(at) ? [] : switched([found], [side], SIDE_SWITCHES.handles);
}
