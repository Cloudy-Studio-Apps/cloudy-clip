import { useCallback } from "react";
import { useKernel, useModule } from "@/core";
import { useClipsLive } from "@/modules/inspector";
import { projectRef, type Clip, type ClipId, type MotionPart } from "@/modules/project";
import { setMotion } from "../motion.commands";
import { motionRef } from "../motion.ref";
import type { MotionEdit } from "../motion.tab.types";
import type { MotionChange } from "../motion.types";

type Change = Omit<MotionChange, "part">;

/**
 * Changes a part of the clips that have it: sliders draw it live on every one of them and send one
 * `motion.set` on release, and then the part plays once. A live edit belongs to the presets it began on:
 * once one of them is another, or gone, it is dropped and never saved.
 */
export function useMotionEdit(clips: readonly Clip[], part: MotionPart): MotionEdit {
  const { bus } = useKernel();
  const project = useModule(projectRef).store;
  const motion = useModule(motionRef);

  const about = useCallback((clip: Clip) => clip.motion?.[part]?.preset, [part]);
  const shown = useCallback(
    (id: ClipId, change: Change) => {
      const state = project.getState();
      return { motion: motion.changed(state, state.clips[id]!, { part, ...change }) ?? {} };
    },
    [motion, part, project],
  );
  const commit = useCallback(
    async (clipIds: readonly ClipId[], change: Change) => {
      const result = await bus.run(setMotion, { clipIds: [...clipIds], part, ...change });
      if (result.ok) motion.playPart(clipIds, part);
    },
    [bus, motion, part],
  );
  return useClipsLive({ clips, about, shown, commit });
}
