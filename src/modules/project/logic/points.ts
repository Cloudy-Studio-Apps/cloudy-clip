import { clamp, createId, lerp } from "@/core";
import type { Micros } from "@/core";
import type { KeyEase, Keyframe, KeyReach, KeyTrack, KeyValue } from "../project.types";
import { BLENDS } from "./blend";
import { kindOf } from "./ease";
import type { EasePoint, PlacedPoint } from "./ease/ease.types";
import { easeOfHandles, segmentHandles } from "./handles";
import { inReach } from "./keys";

/** A point of the segment from `a` to `b`, its number inside the track's range. */
function placed(track: KeyTrack, a: Keyframe, b: Keyframe, { u, p, ease }: EasePoint): PlacedPoint {
  const t = a.t + Math.round(u * (b.t - a.t));
  if (track.blend !== "number" || typeof a.value !== "number" || typeof b.value !== "number") {
    return { t, value: BLENDS[track.blend].between(track, a, b, u), past: 0, ease };
  }
  const { min = -Infinity, max = Infinity } = track;
  const wanted = lerp(a.value, b.value, p);
  // Not `inRange`: a key a turn away would send the value the long way around.
  const value = clamp(wanted, min, max);
  return { t, value, past: wanted - value, ease };
}

/** The curve from one point to the next, still going past the range where the keys can't. */
function easeBetween(a: PlacedPoint, b: Pick<PlacedPoint, "value" | "past">): KeyEase {
  if (a.past === 0 && b.past === 0) return a.ease;
  const change = Number(b.value) - Number(a.value);
  const handles = segmentHandles(a.ease, change + b.past - a.past);
  if (!handles) return a.ease;
  const { out, in: into } = handles;
  return easeOfHandles(
    { out: { x: out.x, v: out.v + a.past }, in: { x: into.x, v: into.v + b.past } },
    change,
  );
}

/** Whether the value stands still between these two curves, so the handles there are in line. */
const levelBetween = (before: KeyEase, after: KeyEase) =>
  segmentHandles(before, 1)?.in.v === 0 && segmentHandles(after, 1)?.out.v === 0;

/**
 * The track with the curve of key `id` made of keys instead (`EaseKind.points`), and those keys' ids.
 * They sit where the curve has them, to the microsecond and not on frames, or a bounce would touch early
 * or late. One that would merge with a neighbor (`reachAt`) is left out, and the curve before it goes on
 * to the next. Undefined when the curve has no points, values jump, or none of them fits.
 */
export function withPoints(
  track: KeyTrack,
  id: string,
  reachAt: (t: Micros) => KeyReach,
): { track: KeyTrack; added: string[] } | undefined {
  const i = track.keys.findIndex((key) => key.id === id);
  const left = track.keys[i];
  const right = track.keys[i + 1];
  if (!left?.ease || !right || track.blend === "step") return undefined;
  const [start, ...inner] = kindOf(left.ease).points?.(left.ease) ?? [];
  if (!start) return undefined;
  const kept: PlacedPoint[] = [{ t: left.t, value: left.value, past: 0, ease: start.ease }];
  for (const point of inner) {
    const at = placed(track, left, right, point);
    const reach = reachAt(at.t);
    if (!inReach(kept.at(-1)!.t, reach) && !inReach(right.t, reach)) kept.push(at);
  }
  if (kept.length === 1) return undefined;
  const end = { value: right.value, past: 0 };
  const eases = kept.map((at, n) => easeBetween(at, kept[n + 1] ?? end));
  const made = kept.map(({ t, value }, n): Keyframe => {
    const ease = eases[n]!;
    if (n === 0) return { ...left, ease };
    const smooth = levelBetween(eases[n - 1]!, ease);
    return { id: createId("key"), t, value, ease, ...(smooth && { smooth }) };
  });
  const keys = [...track.keys];
  keys.splice(i, 1, ...made);
  return { track: { ...track, keys }, added: made.slice(1).map((key) => key.id) };
}
