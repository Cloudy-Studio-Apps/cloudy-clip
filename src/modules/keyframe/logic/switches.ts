// What a side of a key can have or not (a handle, a hold), and turning it on and off.
import { cornerOf, presetEase, projectConfig, type Keyframe } from "@/modules/project";
import type { EaseChange, SideSwitch, SideSwitchId } from "../keyframe.graph.types";
import type { FoundKey, KeySide, KeySides } from "../keyframe.types";
import { gatherChanges } from "./edits";
import { rowId } from "./picking";
import { withOwnSide, withoutSide } from "./shaping";
import { isOff, sideHandle } from "./slopes";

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
 * The changes that switch these sides of the keys: off when every side that can have it has it, else on
 * where it is missing. A smooth key left with a handle off is no longer smooth.
 */
export function switched(
  found: readonly FoundKey[],
  sides: readonly KeySide[],
  what: SideSwitch,
): EaseChange[] {
  const on = !sideState(found, sides, what).on;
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
