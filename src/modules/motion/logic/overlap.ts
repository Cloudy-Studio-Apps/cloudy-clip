/** The keys of a clip that sit where a part of its motion plays, and the clip without them. */
import type { Micros } from "@/core";
import type { AnimationApi, KeyEdit, KeyOwner } from "@/modules/animation";
import {
  isJoined,
  kindOf,
  motionSpans,
  trackValue,
  writeSpan,
  type Clip,
  type KeyEase,
  type KeyTrack,
  type MotionPart,
  type MotionSpan,
  type ProjectState,
} from "@/modules/project";
import { motionConfig } from "../motion.config";
import type { KeptReason } from "../motion.types";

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
function stretchOf(owner: KeyOwner, clip: Clip, part: MotionPart) {
  return keyTimes(owner, clip, STRETCHES[part](clip));
}

const keyTimes = (owner: KeyOwner, clip: Clip, { from, to }: MotionSpan) => ({
  low: owner.toKeyTime(clip.start + from),
  high: owner.toKeyTime(clip.start + to),
});

type Stretch = ReturnType<typeof stretchOf>;

/** The fields with keys in a stretch that move what motion moves. */
function keysIn(owner: KeyOwner, { low, high }: Stretch): string[] {
  return motionConfig.keyPaths.filter((path) =>
    owner.animation[path]?.keys.some(({ t }) => t >= low && t < high),
  );
}

/**
 * The keys a part the clip has meets: whose, where it plays, and the fields. Undefined without the part or
 * any key there, where a transition plays instead of it, and for one that moves nothing (a mask alone).
 */
export function meeting(
  animation: AnimationApi,
  state: ProjectState,
  clip: Clip,
  part: MotionPart,
): { owner: KeyOwner; stretch: Stretch; paths: string[] } | undefined {
  if (!clip.motion?.[part]?.channels.length || (part !== "loop" && isJoined(state, clip, part)))
    return undefined;
  const owner = animation.owner(state, clip.id);
  if (!owner) return undefined;
  const stretch = stretchOf(owner, clip, part);
  const paths = keysIn(owner, stretch);
  return paths.length > 0 ? { owner, stretch, paths } : undefined;
}

/** Whether a key can go at `t` and leave the motion around it as it is. */
function cuts({ keys }: KeyTrack, t: Micros): boolean {
  const next = keys.findIndex((key) => key.t >= t);
  if (next <= 0 || keys[next]!.t === t) return true;
  const { ease } = keys[next - 1]!;
  return !(ease && kindOf(ease).uncuttable);
}

/** Why the keys of a track can't go from a stretch without changing it outside, or undefined when they can. */
function reasonToKeep(
  track: KeyTrack,
  { low, high }: Stretch,
  part: MotionPart,
): KeptReason | undefined {
  if (track.before !== undefined || track.after !== undefined) {
    const inside = track.keys.every(({ t }) => t >= low && t < high);
    return inside && part === "loop" ? undefined : "repeats";
  }
  return cuts(track, low - 1) && cuts(track, high) ? undefined : "curve";
}

/**
 * A track without its keys in the stretch, standing still there and playing as before outside it. With
 * no keys outside there is no track, and `value` is the static one.
 */
function without(track: KeyTrack, { low, high }: Stretch, part: MotionPart) {
  const before = track.keys.some(({ t }) => t < low);
  const after = track.keys.some(({ t }) => t >= high);
  const { ease, inner } = STILL[part];
  const value = trackValue(track, inner(low, high));
  if (!before && !after) return { track: undefined, value };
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

/** The edit that deletes the keys of these fields in a stretch, and the fields that keep them, with why. */
export function clearing(
  owner: KeyOwner,
  paths: readonly string[],
  stretch: Stretch,
  part: MotionPart,
): { edit: KeyEdit; kept: Record<string, KeptReason> } {
  const edit = { ownerId: owner.id, tracks: {}, statics: {} } as Required<KeyEdit>;
  const kept: Record<string, KeptReason> = {};
  for (const path of paths) {
    const track = owner.animation[path]!;
    const reason = reasonToKeep(track, stretch, part);
    if (reason) {
      kept[path] = reason;
      continue;
    }
    const cleared = without(track, stretch, part);
    edit.tracks[path] = cleared.track;
    if (!cleared.track) edit.statics[path] = cleared.value;
  }
  return { edit, kept };
}
