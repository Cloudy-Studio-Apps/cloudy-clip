// What the graph draws for a track: a number as it is, any other value as how far along its keys it is.
import { clamp01, type Micros } from "@/core";
import { easeProgress, timeInKeys, trackValue, type KeyTrack } from "@/modules/project";

/** The number a key sits at on the graph: its value, or its place in the track where values aren't numbers. */
export const graphNumber = (track: KeyTrack, i: number): number =>
  track.blend === "number" ? (track.keys[i]!.value as number) : i;

/**
 * What the curve draws at a time on the keys: the track's value, or the index of the key before it
 * plus how far along the way to the next one it is, held to 0..1 when the track is `bounded`.
 * Undefined where values jump (`step`).
 */
export function graphValue(track: KeyTrack, t: Micros): number | undefined {
  if (track.blend === "step") return undefined;
  if (track.blend === "number") {
    const value = trackValue(track, t);
    return typeof value === "number" && Number.isFinite(value) ? value : undefined;
  }
  const at = timeInKeys(track, t);
  const after = track.keys.findIndex((key) => key.t > at);
  const i = after < 0 ? track.keys.length - 1 : Math.max(0, after - 1);
  const from = track.keys[i]!;
  const to = track.keys[i + 1];
  if (!to || at <= from.t) return i;
  const p = easeProgress(from.ease, (at - from.t) / (to.t - from.t));
  return i + (track.bounded ? clamp01(p) : p);
}
