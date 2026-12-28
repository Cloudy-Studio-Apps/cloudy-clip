import { deepEqual } from "@/core";
import type { KeyEase, KeySegment, KeyTrack } from "../project.types";
import { refitEase, settleEase } from "./ease";
import { projectConfig } from "../project.config";

/** The two values each curve of a track goes between. */
export function segmentsOf(track: KeyTrack): KeySegment[] {
  return track.keys.slice(0, -1).map((key, i) => ({
    id: key.id,
    from: key.value,
    to: track.keys[i + 1]!.value,
  }));
}

function reshaped(track: KeyTrack, ease: KeyEase, was: KeySegment, now: KeySegment): KeyEase {
  const values = [was.from, was.to, now.from, now.to];
  if (track.blend !== "number" || !values.every((value) => typeof value === "number")) {
    const same = deepEqual(was.from, now.from) && deepEqual(was.to, now.to);
    return same ? ease : settleEase(ease)!;
  }
  const [a, b, c, d] = values as [number, number, number, number];
  const from = b - a;
  const to = d - c;
  // Moving both keys alike leaves only rounding.
  return Math.abs(to - from) <= projectConfig.ease.zeroChange * Math.abs(from)
    ? ease
    : refitEase(ease, from, to);
}

/**
 * The track with its curves fitted to its keys after an edit, `was` being the segments they were
 * made for, by the id of their left key. A curve is a multiple of the change between its keys, so
 * on another change a tall one would throw the value far away: it keeps its size instead. A curve
 * `was` doesn't name stays as given. Every edit of keys ends here.
 */
export function reshape(track: KeyTrack, was: readonly KeySegment[]): KeyTrack {
  const before = new Map(was.map((segment) => [segment.id, segment]));
  const after = new Map(segmentsOf(track).map((segment) => [segment.id, segment]));
  const keys = track.keys.map((key) => {
    const old = before.get(key.id);
    if (!old || !key.ease) return key;
    // Now last, its curve isn't played: one fitted to no change waits for the next key at its size.
    const now = after.get(key.id) ?? { ...old, to: old.from };
    const ease = reshaped(track, key.ease, old, now);
    return ease === key.ease ? key : { ...key, ease };
  });
  return { ...track, keys };
}
