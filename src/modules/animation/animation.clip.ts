import type { PointReader } from "@/core";
import {
  animatedClip,
  compositionClips,
  contentTime,
  formatOfTrack,
  frameDuration,
  projectRef,
  setAnimation,
  timeOfContent,
  type Clip,
  type ProjectState,
  type Track,
} from "@/modules/project";
import { keyTargets } from "./animation.points";
import type { KeyField, KeyOwner, KeyOwnerKind, KeyTarget } from "./animation.types";
import { defineKeyOwner } from "./logic/define";

/** The fields every target gives a clip, by path. The first target to declare a path has it. */
function keyedPaths(points: PointReader, clip: Clip, track: Track) {
  const paths = new Map<string, { field: KeyField; target: KeyTarget }>();
  for (const target of points.get(keyTargets)) {
    for (const field of target.fields(clip, track)) {
      if (!paths.has(field.path)) paths.set(field.path, { field, target });
    }
  }
  return paths;
}

/** A clip as an owner. Its fields are built the first time they are read. */
function clipOwner(points: PointReader, state: ProjectState, clip: Clip, track: Track): KeyOwner {
  let paths: ReturnType<typeof keyedPaths> | undefined;
  let fields: readonly KeyField[] | undefined;
  const keyed = () => (paths ??= keyedPaths(points, clip, track));
  const format = formatOfTrack(state, track.id);
  return {
    id: clip.id,
    kind: "clip",
    sound: track.kind === "audio",
    animation: clip.animation ?? {},
    start: clip.start,
    end: clip.start + clip.duration - 1,
    frame: frameDuration(format),
    fps: format.fps,
    toKeyTime: (time) => contentTime(clip, time),
    toTimeline: (t) => timeOfContent(clip, t),
    get fields() {
      return (fields ??= [...keyed().values()].map(({ field }) => field));
    },
    read: (field, time) => field.read(animatedClip(clip, time)),
    write(draft, animation) {
      const target = draft.clips[clip.id];
      if (target) setAnimation(target, animation);
    },
    async afterWrite(ctx, changed) {
      const { store } = ctx.require(projectRef);
      const targets = new Set(changed.flatMap((path) => keyed().get(path)?.target ?? []));
      for (const target of targets) {
        // An earlier target may have deleted the clip.
        if (store.getState().clips[clip.id]) await target.afterWrite?.(ctx, clip.id, clip);
      }
    },
  };
}

/** Clips as owners of keys: their fields come from `keyTargets`, their time is `contentTime`. */
export function clipOwners(points: PointReader): KeyOwnerKind {
  const ownerOf = (state: ProjectState, clip: Clip | undefined) => {
    const track = clip && state.tracks[clip.trackId];
    return clip && track && clipOwner(points, state, clip, track);
  };
  return defineKeyOwner({
    kind: "clip",
    ids: "a clip id",
    find: (state, id) => ownerOf(state, state.clips[id]),
    animated: (state, compositionId) =>
      compositionClips(state, compositionId).flatMap((clip) =>
        Object.values(clip.animation ?? {}).some(({ keys }) => keys.length > 0)
          ? (ownerOf(state, clip) ?? [])
          : [],
      ),
  });
}
