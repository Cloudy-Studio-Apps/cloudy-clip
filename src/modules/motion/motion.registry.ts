import type { PointReader } from "@/core";
import { patchSchema, propTypes, type ElementApi } from "@/modules/element";
import { changedMotion } from "./motion.change";
import { motionConfig } from "./motion.config";
import { createPresetList } from "./motion.presets";
import type { MotionPresets } from "./motion.types";

/** The presets of one kernel, from the `motionPresets` point and the transitions, and what they make of a clip. */
export function createMotionApi(points: PointReader, elements: ElementApi): MotionPresets {
  const all = createPresetList(points);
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
    supported(state, clip) {
      const groups = elements.get(clip.kind ?? "media")?.groups ?? [];
      return (
        state.tracks[clip.trackId]?.kind === "video" &&
        motionConfig.needs.every((id) => groups.some((group) => group.id === id))
      );
    },
    changed: (state, clip, change) => changedMotion(api, state, clip, change),
  };
  return api;
}
