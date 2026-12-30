import { useEffect, useMemo } from "react";
import { useKernel, useModule } from "@/core";
import { createPropsLive } from "@/modules/inspector";
import { previewRef } from "@/modules/preview";
import { projectRef, type Clip, type ClipId, type MotionPart } from "@/modules/project";
import { setMotion } from "../motion.commands";
import { motionRef } from "../motion.ref";
import type { MotionEdit } from "../motion.tab.types";
import type { MotionChange } from "../motion.types";

/**
 * Changes a part of the clips that have it: sliders draw it live on every one of them and send one
 * `motion.set` on release, and then the part plays once. A live edit belongs to the presets it began on:
 * once one of them is another, or gone, it is dropped and never saved.
 */
export function useMotionEdit(clips: readonly Clip[], part: MotionPart): MotionEdit {
  const { bus } = useKernel();
  const project = useModule(projectRef).store;
  const preview = useModule(previewRef);
  const motion = useModule(motionRef);
  const key = JSON.stringify(
    clips.flatMap(({ id, motion: own }) => (own?.[part] ? [[id, own[part].preset]] : [])),
  );

  const edit = useMemo(() => {
    const about = JSON.parse(key) as [ClipId, string][];
    const clipIds = about.map(([id]) => id);
    const isSame = () => {
      const { clips: now } = project.getState();
      return about.every(([id, preset]) => now[id]?.motion?.[part]?.preset === preset);
    };
    const set = async (change: Omit<MotionChange, "part">) => {
      const result = await bus.run(setMotion, { clipIds, part, ...change });
      if (result.ok) motion.playPart(clipIds, part);
    };
    const shown = (id: ClipId, change: Omit<MotionChange, "part">) => {
      const state = project.getState();
      try {
        return { motion: motion.changed(state, state.clips[id]!, { part, ...change }) ?? {} };
      } catch {
        // What it can't be is told on the release, by the command.
        return null;
      }
    };
    const live = createPropsLive({
      preview(change) {
        const held = change !== null && isSame();
        for (const id of clipIds) preview.previewProps(id, held ? shown(id, change) : null);
      },
      // The clips can differ: the command itself leaves out those that stay the same.
      read: () => (about.length > 0 && isSame() ? {} : null),
      commit: set,
    });
    return { key, live, set: (change: Omit<MotionChange, "part">) => void set(change) };
  }, [bus, key, motion, part, preview, project]);

  useEffect(() => () => edit.live.dispose(), [edit]);
  return edit;
}
