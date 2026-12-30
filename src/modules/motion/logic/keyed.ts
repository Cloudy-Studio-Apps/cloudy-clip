/** A part a clip doesn't have, whose place in the clip has keyframes: what the keys card shows. */
import type { AnimationApi } from "@/modules/animation";
import { formatValue } from "@/modules/keyframe";
import type { Clip, MotionPart, MotionSpan, ProjectState } from "@/modules/project";
import { motionConfig } from "../motion.config";
import type { KeyedField } from "../motion.tab.types";
import type { MotionViewState } from "../motion.types";

const ends = (clip: Clip) => Math.min(motionConfig.keys.ends, Math.round(clip.duration / 2));

/** What counts as entering, leaving and staying while no part says when it plays, from the clip's start. */
const PLACES: Record<MotionPart, (clip: Clip) => MotionSpan> = {
  in: (clip) => ({ from: 0, to: ends(clip) }),
  out: (clip) => ({ from: clip.duration - ends(clip), to: clip.duration }),
  loop: (clip) => ({ from: ends(clip), to: clip.duration - ends(clip) }),
};

/** A clip's fields with keys where a part it doesn't have would be. */
function fieldsOf(
  animation: AnimationApi,
  state: ProjectState,
  clip: Clip,
  part: MotionPart,
  made: MotionViewState["made"],
): KeyedField[] {
  const owner = clip.motion?.[part] ? undefined : animation.owner(state, clip.id);
  if (!owner) return [];
  /** The part each of the keys Convert made comes from: wherever they are, they are that part's only. */
  const from = new Map(
    motionConfig.story.flatMap((one) =>
      (made[clip.id]?.[one] ?? []).map(({ keyId }) => [keyId, one] as const),
    ),
  );
  const place = PLACES[part](clip);
  return motionConfig.keyPaths.flatMap((path) => {
    const field = animation.field(owner, path);
    const keys = (owner.animation[path]?.keys ?? []).flatMap((key) => {
      const time = owner.toTimeline(key.t) - clip.start;
      const maker = from.get(key.id);
      const is = maker ? maker === part : time >= place.from && time < place.to;
      return is ? [{ ...key, time }] : [];
    });
    if (!field || keys.length === 0) return [];
    // Those of a part can be anywhere: they show from the first to the last.
    const start = Math.min(place.from, keys[0]!.time);
    const end = Math.max(place.to, keys.at(-1)!.time);
    return {
      path,
      label: field.label,
      keys: keys.map(({ id }) => ({ ownerId: clip.id, path, keyId: id })),
      at: keys.map(({ time }) => (time - start) / (end - start)),
      first: formatValue(keys[0]!.value, field, true),
      last: formatValue(keys.at(-1)!.value, field, true),
    };
  });
}

/**
 * The fields with keys where a part the clip doesn't have would be; none when it has the part. Of several clips, only
 * when all were converted: each field as the first that has it shows it, with the keys of all.
 */
export function keyedFields(
  animation: AnimationApi,
  state: ProjectState,
  clips: readonly Clip[],
  part: MotionPart,
  made: MotionViewState["made"],
): KeyedField[] {
  if (clips.length > 1 && !clips.every(({ id }) => made[id]?.[part])) return [];
  const each = clips.map((clip) => fieldsOf(animation, state, clip, part, made));
  if (each.some((fields) => fields.length === 0)) return [];
  return motionConfig.keyPaths.flatMap((path) => {
    const same = each.flat().filter((field) => field.path === path);
    return same[0] ? { ...same[0], keys: same.flatMap(({ keys }) => keys) } : [];
  });
}
