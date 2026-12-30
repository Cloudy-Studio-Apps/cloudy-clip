import { useEffect, useMemo } from "react";
import { useKernel, useModule } from "@/core";
import { createPropsLive } from "@/modules/inspector";
import { previewRef } from "@/modules/preview";
import { projectRef, type Clip, type MotionPart } from "@/modules/project";
import { setMotion } from "../motion.commands";
import { motionRef } from "../motion.ref";
import type { MotionChange, MotionEdit } from "../motion.types";

/**
 * Changes a part of the clips that have it: sliders draw it live on every one of them and send one
 * `motion.set` on release, and then the part plays once.
 */
export function useMotionEdit(clips: readonly Clip[], part: MotionPart): MotionEdit {
  const { bus } = useKernel();
  const project = useModule(projectRef).store;
  const preview = useModule(previewRef);
  const motion = useModule(motionRef);
  const ids = clips
    .filter((clip) => clip.motion?.[part])
    .map(({ id }) => id)
    .join();

  const edit = useMemo(() => {
    const clipIds = ids === "" ? [] : ids.split(",");
    const set = async (change: Omit<MotionChange, "part">) => {
      const result = await bus.run(setMotion, { clipIds, part, ...change });
      if (result.ok) motion.playPart(clipIds, part);
    };
    const live = createPropsLive({
      preview(change) {
        const state = project.getState();
        for (const id of clipIds) {
          const clip = change ? state.clips[id] : undefined;
          // Gone while the slider was held.
          const has = clip?.motion?.[part];
          preview.previewProps(
            id,
            has ? { motion: motion.changed(state, clip, { part, ...change }) ?? {} } : null,
          );
        }
      },
      // The clips can differ: the command itself leaves out those that stay the same.
      read: () => (clipIds.length > 0 ? {} : null),
      commit: set,
    });
    return { live, set: (change: Omit<MotionChange, "part">) => void set(change) };
  }, [bus, ids, motion, part, preview, project]);

  useEffect(() => () => edit.live.dispose(), [edit]);
  return edit;
}
