import { deepEqual } from "@/core";
import type { KeyOwner } from "@/modules/animation";
import { bends, reshape, type Keyframe, type KeyTrack } from "@/modules/project";
import { easeTrack } from "./sides";

/** Whether two keys have the same curve: none is linear. */
const alike = (a: Keyframe, b: Keyframe) => deepEqual(a.ease, b.ease) || !(bends(a) || bends(b));

/** The track with this curve as its last key's own. */
const withOwn = (track: KeyTrack, ease: Keyframe["ease"]): KeyTrack => ({
  ...track,
  keys: [...track.keys.slice(0, -1), { ...track.keys.at(-1)!, ease }],
});

/**
 * The track with the last key's own curve, which no segment shows, taken from the segment before it,
 * so a key added after goes on as the row looks. A curve sized for its two values (a `value` one, or
 * a tall one) can't go on past them: the last key gets a linear one.
 */
function carried(track: KeyTrack): KeyTrack {
  // Fitted from any change to none, a curve that has a size comes out linear, or as a `value` one.
  const was = [{ id: track.keys.at(-1)!.id, from: 0, to: 1 }];
  const fitted = reshape(withOwn(track, track.keys.at(-2)!.ease), was).keys.at(-1)!.ease;
  return withOwn(track, fitted?.kind === "value" ? { kind: "linear" } : fitted);
}

/**
 * `next` with the last key's own curve following the segment before it (`carried`), where a change
 * from `track` gave that segment another curve and both were the same: one that differed stays.
 */
export function withLastCurve(track: KeyTrack, next: KeyTrack): KeyTrack {
  const [before, last] = track.keys.slice(-2);
  const [changed, own] = next.keys.slice(-2);
  if (track.blend === "step" || !before || !last || !changed || own?.id !== last.id) return next;
  return alike(before, last) && !alike(before, changed) ? carried(next) : next;
}

/** The track with the last key's own curve that of the segment before it, its start eased by `amount`. */
export function withLastEased(owner: KeyOwner, track: KeyTrack, amount: number): KeyTrack {
  if (track.blend === "step" || track.keys.length < 2) return track;
  const { keys } = carried(track);
  const own = keys.at(-1)!;
  // A stand-in for the key to come gives the last one a segment to ease.
  const ahead = { ...track, keys: [...keys, { ...own, id: "" }] };
  const { ease } = easeTrack(owner, ahead, new Set([own.id]), ["out"], amount).track.keys.at(-2)!;
  return withOwn(track, ease);
}
