/** The keys of a clip that sit where a part of its motion plays, and the clip without them. */
import type { Micros } from "@/core";
import type { KeyEdit, KeyOwner } from "@/modules/animation";
import {
  kindOf,
  motionSpans,
  trackValue,
  writeSpan,
  type Clip,
  type KeyEase,
  type KeyTrack,
  type MotionPart,
  type MotionSpan,
} from "@/modules/project";
import { motionConfig } from "../motion.config";

/** Where each part plays, its wait included, in time from the clip's start. */
const STRETCHES: Record<MotionPart, (clip: Clip) => MotionSpan> = {
  in: (clip) => ({ from: 0, to: Math.min(motionSpans(clip).in!.to, clip.duration) }),
  out: (clip) => ({ from: Math.max(0, motionSpans(clip).out!.from), to: clip.duration }),
  loop: (clip) => ({ from: 0, to: clip.duration }),
};

/**
 * How a value stands still through a cleared stretch, at the one it has at its inner end: the curve of
 * the key before it, and the time (in a stretch from `low` up to `high`) that has that value.
 */
const AFTER = {
  ease: { kind: "hold", at: 0 },
  inner: (_low: Micros, high: Micros) => high,
} as const;
const BEFORE = { ease: { kind: "hold" }, inner: (low: Micros) => low - 1 } as const;
const STILL: Record<MotionPart, { ease: KeyEase; inner(low: Micros, high: Micros): Micros }> = {
  in: AFTER,
  out: BEFORE,
  loop: AFTER,
};

/** The stretch a part the clip has plays in, in its keys' time: from `low` up to `high`, not included. */
export function stretchOf(owner: KeyOwner, clip: Clip, part: MotionPart) {
  const { from, to } = STRETCHES[part](clip);
  return { low: owner.toKeyTime(clip.start + from), high: owner.toKeyTime(clip.start + to) };
}

type Stretch = ReturnType<typeof stretchOf>;

/** The fields with keys in a stretch that move what motion moves. */
export function keysIn(owner: KeyOwner, { low, high }: Stretch): string[] {
  return motionConfig.keyPaths.filter((path) =>
    owner.animation[path]?.keys.some(({ t }) => t >= low && t < high),
  );
}

/** Whether a key can go at `t` and leave the motion around it as it is. */
function cuts({ keys }: KeyTrack, t: Micros): boolean {
  const next = keys.findIndex((key) => key.t >= t);
  if (next <= 0 || keys[next]!.t === t) return true;
  const { ease } = keys[next - 1]!;
  return !(ease && kindOf(ease).uncuttable);
}

/**
 * A track without its keys in the stretch, standing still there and playing as before outside it. With
 * no keys outside there is no track, and `value` is the static one. Undefined when that can't be done:
 * keys that make laps outside it, or a curve over its edge that can't be cut (Bounce, Spring…).
 */
function without(track: KeyTrack, { low, high }: Stretch, part: MotionPart) {
  const before = track.keys.some(({ t }) => t < low);
  const after = track.keys.some(({ t }) => t >= high);
  const { ease, inner } = STILL[part];
  const repeats = track.before !== undefined || track.after !== undefined;
  const alone = !before && !after;
  if (repeats ? !(alone && part === "loop") : !(cuts(track, low - 1) && cuts(track, high))) {
    return undefined;
  }
  const value = trackValue(track, inner(low, high));
  if (alone) return { track: undefined, value };
  const cleared = writeSpan(track, low, high - 1, [], value);
  // On the outer side nothing is seen: no key is added where there was none.
  const keys = cleared.keys.filter(({ t }) =>
    t < low ? before || part === "out" : after || part !== "out",
  );
  const last = keys.filter(({ t }) => t < low).length - 1;
  return {
    track: { ...cleared, keys: keys.map((key, i) => (i === last ? { ...key, ease } : key)) },
    value,
  };
}

/** The edit that deletes the keys of these fields in a stretch. A field where it can't be done keeps them. */
export function clearing(
  owner: KeyOwner,
  paths: readonly string[],
  stretch: Stretch,
  part: MotionPart,
): KeyEdit {
  const edit = { ownerId: owner.id, tracks: {}, statics: {} } as Required<KeyEdit>;
  for (const path of paths) {
    const cleared = without(owner.animation[path]!, stretch, part);
    if (!cleared) continue;
    edit.tracks[path] = cleared.track;
    if (!cleared.track) edit.statics[path] = cleared.value;
  }
  return edit;
}
