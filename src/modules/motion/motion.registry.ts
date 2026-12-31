import type { PointReader } from "@/core";
import { patchSchema, propTypes, type ElementApi } from "@/modules/element";
import { IDENTITY_SPACE, type Clip } from "@/modules/project";
import { changedMotion } from "./motion.change";
import { motionConfig } from "./motion.config";
import { notInSpace } from "./motion.guards";
import { createPresetList } from "./motion.presets";
import type { MotionPresets } from "./motion.types";

/** The presets of one kernel, from the `motionPresets` point and the transitions, and what they make of a clip. */
export function createMotionApi(points: PointReader, elements: ElementApi): MotionPresets {
  const all = createPresetList(points);
  const takes = (clip: Clip, ids: readonly string[]) => {
    const groups = elements.get(clip.kind ?? "media")?.groups ?? [];
    return ids.every((id) => groups.some((group) => group.id === id));
  };
  const api: MotionPresets = {
    list(part) {
      const presets = all();
      return part ? presets.filter(({ parts }) => parts.includes(part)) : presets;
    },
    find: (id) => all().find((preset) => preset.id === id),
    optionsSchema: (preset) =>
      patchSchema(preset.properties, {
        propType: (name) => points.find(propTypes, name),
        groups: [],
      }),
    supported: (state, clip) =>
      state.tracks[clip.trackId]?.kind === "video" && takes(clip, motionConfig.needs),
    changed(state, clip, change) {
      const motion = changedMotion(api, state, clip, change);
      const turns = motion?.[change.part]?.channels.some(({ field }) => field in IDENTITY_SPACE);
      if (turns && !takes(clip, [motionConfig.needsInSpace])) throw notInSpace(clip.id);
      return motion;
    },
  };
  return api;
}
