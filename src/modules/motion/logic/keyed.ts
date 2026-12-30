/** A part a clip doesn't have, whose place in the clip has keyframes: what the keys card shows. */
import type { AnimationApi } from "@/modules/animation";
import { formatValue } from "@/modules/keyframe";
import type { Clip, MotionPart, MotionSpan, ProjectState } from "@/modules/project";
import { motionConfig } from "../motion.config";
import type { KeyedField } from "../motion.tab.types";

const ends = (clip: Clip) => Math.min(motionConfig.keys.ends, Math.round(clip.duration / 2));

/** What counts as entering, leaving and staying while no part says when it plays, from the clip's start. */
const PLACES: Record<MotionPart, (clip: Clip) => MotionSpan> = {
  in: (clip) => ({ from: 0, to: ends(clip) }),
  out: (clip) => ({ from: clip.duration - ends(clip), to: clip.duration }),
  loop: (clip) => ({ from: ends(clip), to: clip.duration - ends(clip) }),
};

/** The fields with keys where a part the clip doesn't have would be; none when it has the part. */
export function keyedFields(
  animation: AnimationApi,
  state: ProjectState,
  clip: Clip,
  part: MotionPart,
): KeyedField[] {
  const owner = clip.motion?.[part] ? undefined : animation.owner(state, clip.id);
  if (!owner) return [];
  const { from, to } = PLACES[part](clip);
  return motionConfig.keyPaths.flatMap((path) => {
    const field = animation.field(owner, path);
    const keys = (owner.animation[path]?.keys ?? []).flatMap((key) => {
      const time = owner.toTimeline(key.t) - clip.start;
      return time >= from && time < to ? [{ ...key, time }] : [];
    });
    if (!field || keys.length === 0) return [];
    return {
      path,
      label: field.label,
      keys: keys.map(({ id }) => ({ ownerId: clip.id, path, keyId: id })),
      at: keys.map(({ time }) => (time - from) / (to - from)),
      first: formatValue(keys[0]!.value, field, true),
      last: formatValue(keys.at(-1)!.value, field, true),
    };
  });
}
