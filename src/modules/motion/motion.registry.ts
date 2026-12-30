import type { PointReader } from "@/core";
import { patchSchema, propTypes, type ElementApi } from "@/modules/element";
import { changedMotion } from "./motion.change";
import { motionPresets } from "./motion.points";
import type { MotionApi } from "./motion.types";

/** The shared groups an element must take for its clips to have motion. */
const NEEDED = ["transform", "composite"];

/** The motion API of one kernel: presets from the `motionPresets` point. */
export function createMotionApi(points: PointReader, elements: ElementApi): MotionApi {
  const api: MotionApi = {
    list(part) {
      const presets = points.get(motionPresets);
      return part ? presets.filter(({ parts }) => parts.includes(part)) : presets;
    },
    find: (id) => points.find(motionPresets, id),
    optionsSchema: (preset) =>
      patchSchema(preset.properties, {
        propType: (name) => points.find(propTypes, name),
        groups: [],
      }),
    supported(state, clip) {
      const groups = elements.get(clip.kind ?? "media")?.groups ?? [];
      return (
        state.tracks[clip.trackId]?.kind === "video" &&
        NEEDED.every((id) => groups.some((group) => group.id === id))
      );
    },
    changed: (state, clip, change) => changedMotion(api, state, clip, change),
  };
  return api;
}
