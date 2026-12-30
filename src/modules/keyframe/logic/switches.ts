// What a side of a key can have or not (a handle, a hold), and turning it on and off.
import { deepEqual } from "@/core";
import {
  isOff,
  sideHandle,
  SIDES,
  turned,
  withoutSide,
  withOwnSide,
  type KeySide,
} from "@/modules/animation";
import {
  cornerOf,
  presetEase,
  projectConfig,
  type Keyframe,
  type KeyTrack,
} from "@/modules/project";
import type { EaseChange, SideStep, SideSwitch, SideSwitchId } from "../keyframe.graph.types";
import type { FoundKey, KeySides } from "../keyframe.types";
import { gatherChanges } from "./edits";
import { rowId } from "./picking";

/** Said of a side without a segment, and of a value that jumps. */
const NO_CURVE: Record<KeySides, string> = {
  in: "There is no curve on the left of the key.",
  out: "There is no curve on the right of the key.",
  both: "There is no curve on either side of the key.",
};

/**
 * Everything a side of a key can switch: the pictures, their tooltips, the shortcuts and the menu
 * follow it.
 */
export const SIDE_SWITCHES: Record<SideSwitchId, SideSwitch> = {
  handles: {
    input: "handle",
    labels: { in: "Left handle", out: "Right handle" },
    hints: {
      in: "Shape how the value comes into the key",
      out: "Shape how the value leaves the key",
    },
    blocked: (side, at) => {
      if (!side) return NO_CURVE[at];
      return side.handles
        ? undefined
        : "This curve has no handles, like Hold, Bounce and Elastic. Choose Ease or Linear first.";
    },
    isOn: (side) => side.handles !== undefined && !isOff(side),
    on: withOwnSide,
    off: withoutSide,
  },
  hold: {
    input: "hold",
    labels: { in: "Hold left", out: "Hold right" },
    hints: {
      in: "Wait at the value before, then jump at this key",
      out: "Wait at this value, then jump at the next key",
    },
    blocked: (side, at) => (side ? undefined : NO_CURVE[at]),
    // Wherever it jumps, so Hold takes a Jump away too.
    isOn: ({ ease }) => cornerOf(ease) !== undefined,
    on: () => presetEase("hold")!,
    off: () => presetEase(projectConfig.ease.first)!,
  },
};

/** The handles switch turning a handle to a speed, in the field's units per second. */
export const atSpeed = (speed: number): SideSwitch => ({
  ...SIDE_SWITCHES.handles,
  // A handle already out is turned too.
  isOn: () => false,
  on: (at) => turned(at, speed),
});

/**
 * Whether these sides of the keys have it: on when every side that can have it does. `why` says why none
 * can.
 */
export function sideState(
  found: readonly FoundKey[],
  sides: readonly KeySide[],
  what: SideSwitch,
): { on: boolean; why?: string } {
  if (found.length === 0) return { on: false, why: "Select a key first." };
  const all = found.flatMap(({ owner, track, key }) => {
    const i = track.keys.indexOf(key);
    return sides.map((side) => {
      const at = sideHandle(owner, track, i, side);
      return { at, why: what.blocked(at, side) };
    });
  });
  const able = all.filter(({ why }) => why === undefined);
  // A curve that can't have it says more than a side without a curve.
  if (able.length === 0) {
    const none = sides.length > 1 ? NO_CURVE.both : all[0]?.why;
    return { on: false, why: all.find(({ at }) => at)?.why ?? none };
  }
  return { on: able.every(({ at }) => at && what.isOn(at)) };
}

/**
 * The changes that switch these sides of the keys on, or off, where they aren't so yet. A smooth key left
 * with a handle off is no longer smooth.
 */
export function switched(
  found: readonly FoundKey[],
  sides: readonly KeySide[],
  what: SideSwitch,
  on: boolean,
): EaseChange[] {
  const rows = new Map<string, Keyframe[]>();
  return gatherChanges((edit) => {
    for (const { ref, owner, track, key } of found) {
      const row = rowId(ref.ownerId, ref.path);
      // Two picked neighbors share a segment: the second side changes the curve the first one left.
      const keys = rows.get(row) ?? [...track.keys];
      rows.set(row, keys);
      const i = track.keys.indexOf(key);
      const sideAt = (side: KeySide) => sideHandle(owner, { ...track, keys }, i, side);
      for (const side of sides) {
        const at = sideAt(side);
        if (!at || what.blocked(at, side) || what.isOn(at) === on) continue;
        const left = keys[at.left]!;
        const ease = on ? what.on(at) : what.off(at);
        keys[at.left] = { ...left, ease };
        edit({ ...ref, keyId: left.id }).ease = ease;
        if (key.smooth && isOff(sideAt(side)!)) edit(ref).smooth = false;
      }
    }
  });
}

/**
 * What these steps, one after the other, change on these sides of the keys, and how many of the keys had a
 * side changed. `why` when no side of any key can take one of them.
 */
export function sidesSet(
  found: readonly FoundKey[],
  sides: readonly KeySide[],
  steps: readonly SideStep[],
): { why: string } | { changes: EaseChange[]; changed: number } {
  const tracks = new Map<string, KeyTrack>();
  const touched = new Set<FoundKey>();
  /** A key as the steps so far leave it. */
  const now = (one: FoundKey): FoundKey => {
    const track = tracks.get(rowId(one.ref.ownerId, one.ref.path)) ?? one.track;
    return { ...one, track, key: track.keys[one.track.keys.indexOf(one.key)]! };
  };
  for (const { what, on, keepsSmooth } of steps) {
    const { why } = sideState(found.map(now), sides, what);
    if (why !== undefined) return { why };
    for (const one of found) {
      const at = now(one);
      const both = keepsSmooth && at.key.smooth && !sideState([at], sides, what).why;
      for (const { key, ...change } of switched([at], both ? SIDES : sides, what, on)) {
        const row = rowId(key.ownerId, key.path);
        const track = tracks.get(row) ?? at.track;
        const keys = track.keys.map((k) =>
          k.id === key.keyId ? { ...k, ...(change as Partial<Keyframe>) } : k,
        );
        if (deepEqual(keys, track.keys)) continue;
        tracks.set(row, { ...track, keys });
        touched.add(one);
      }
    }
  }
  const changes = gatherChanges((edit) => {
    for (const { ref, track } of found) {
      const next = tracks.get(rowId(ref.ownerId, ref.path));
      next?.keys.forEach((key, i) => {
        const was = track.keys[i]!;
        const place = { ...ref, keyId: key.id };
        if (!deepEqual(key.ease, was.ease)) edit(place).ease = key.ease;
        if (key.smooth !== was.smooth) edit(place).smooth = key.smooth;
      });
    }
  });
  return { changes, changed: changes.length > 0 ? touched.size : 0 };
}
