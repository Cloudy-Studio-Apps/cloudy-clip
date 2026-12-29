import { reachAt, type KeyOwner } from "@/modules/animation";
import {
  inReach,
  reshape,
  segmentsOf,
  type Keyframe,
  type KeySegment,
  type KeyTrack,
} from "@/modules/project";

/**
 * The track with new keys put on it: each replaces the keys it lands on (`reachAt`), and tall curves
 * keep their size. `from` is what the curves of the new keys were made for, by the new keys' ids.
 */
export function landKeys(
  owner: KeyOwner,
  track: KeyTrack,
  added: readonly Keyframe[],
  from: readonly KeySegment[],
): KeyTrack {
  const landings = added.map(({ t }) => reachAt(owner, t));
  const kept = track.keys.filter((k) => !landings.some((reach) => inReach(k.t, reach)));
  const keys = [...kept, ...added].sort((a, b) => a.t - b.t);
  return reshape({ ...track, keys }, [...segmentsOf(track), ...from]);
}
