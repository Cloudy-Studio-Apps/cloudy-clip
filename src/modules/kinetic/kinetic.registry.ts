import type { PointReader } from "@/core";
import type { MotionApi } from "@/modules/motion";
import type { ProjectApi } from "@/modules/project";
import { isTextClip } from "@/modules/text";
import { playsAt } from "./logic/make";
import { animationRun } from "./logic/run";
import { textAnimationPresets } from "./kinetic.points";
import type { KineticApi } from "./kinetic.types";

/** The presets of one kernel, from the `textAnimationPresets` point, and what plays an animation once. */
export function createKineticApi(
  points: PointReader,
  project: ProjectApi,
  motion: MotionApi,
): KineticApi {
  const all = () => points.get(textAnimationPresets);
  return {
    list: (when) => (when ? all().filter((preset) => playsAt(preset, when)) : all()),
    find: (id) => all().find((preset) => preset.id === id),
    supported: isTextClip,
    playOnce(clipIds, animationId) {
      const { clips } = project.store.getState();
      const run = animationRun(
        clipIds.flatMap((id) => clips[id] ?? []),
        animationId,
      );
      if (run) motion.playRun(run);
    },
  };
}
