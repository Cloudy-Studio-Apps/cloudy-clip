import { deepEqual } from "@/core";
import { bends, reshape, type Keyframe, type KeyTrack } from "@/modules/project";

/** Whether two keys have the same curve: none is linear. */
const alike = (a: Keyframe, b: Keyframe) => deepEqual(a.ease, b.ease) || !(bends(a) || bends(b));

/**
 * `next` with the last key's own curve, which no segment shows, following the segment before it:
 * where a change of curves from `track` replaced that segment's and both were the same, they stay
 * the same, so a key added after goes on as the row looks. A curve sized for its two values (a
 * `value` one, or a tall one) can't go on past them: the last key gets a linear one.
 */
export function withLastCurve(track: KeyTrack, next: KeyTrack): KeyTrack {
  const [before, last] = track.keys.slice(-2);
  const [changed, own] = next.keys.slice(-2);
  if (track.blend === "step" || !before || !last || !changed || !own) return next;
  if (!alike(before, last) || alike(before, changed)) return next;
  const withOwn = (ease: Keyframe["ease"]) => ({
    ...next,
    keys: [...next.keys.slice(0, -1), { ...own, ease }],
  });
  // Fitted to no change, a curve that has a size comes out linear, or as a `value` one.
  const was = [{ id: own.id, from: before.value, to: last.value }];
  const fitted = reshape(withOwn(changed.ease), was).keys.at(-1)!.ease;
  return withOwn(fitted?.kind === "value" ? { kind: "linear" } : fitted);
}
