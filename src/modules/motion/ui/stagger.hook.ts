import { useMemo } from "react";
import { useKernel, useModule } from "@/core";
import type { Micros } from "@/core";
import { previewRef } from "@/modules/preview";
import { projectRef } from "@/modules/project";
import { staggered } from "../logic/order";
import { staggerMotion } from "../motion.commands";
import { motionRef } from "../motion.ref";
import type { MotionSubject } from "../motion.tab.types";
import type { StaggerOrder } from "../motion.types";

/** Starts a part of the clips one after another: `input` draws it live, `commit` runs `motion.stagger`. */
export function useStagger({ having, part }: MotionSubject) {
  const { bus } = useKernel();
  const project = useModule(projectRef).store;
  const preview = useModule(previewRef);
  const motion = useModule(motionRef);
  return useMemo(() => {
    const clipIds = having.map(({ id }) => id);
    const cancel = () => clipIds.forEach((id) => preview.previewProps(id, null));
    return {
      cancel,
      input(gap: Micros, order: StaggerOrder) {
        for (const { clip, motion: next } of staggered(
          project.getState(),
          having,
          part,
          gap,
          order,
        )) {
          preview.previewProps(clip.id, { motion: next });
        }
      },
      async commit(gap: Micros, order: StaggerOrder) {
        const result = await bus.run(staggerMotion, { clipIds, part, gap, order });
        cancel();
        if (result.ok) motion.playPart(clipIds, part);
      },
    };
  }, [bus, having, motion, part, preview, project]);
}
