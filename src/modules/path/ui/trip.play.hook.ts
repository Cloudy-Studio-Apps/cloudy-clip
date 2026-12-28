import { useCallback } from "react";
import { useKernel, useModule } from "@/core";
import { play, seek } from "@/modules/preview";
import { projectRef } from "@/modules/project";
import { followerOf } from "../logic/followers";
import { pathRef } from "../path.ref";

/**
 * Shows a clip's new trip: selects its bar, goes to where it leaves (a clip behind others leaves
 * after its start) and plays.
 */
export function useTripPlay(): (clipId: string) => Promise<void> {
  const { bus } = useKernel();
  const { selectBar } = useModule(pathRef);
  const project = useModule(projectRef).store.api;
  return useCallback(
    async (clipId) => {
      selectBar(clipId);
      const leaves = followerOf(project.getState(), clipId)?.leaves;
      if (leaves === undefined) return;
      await bus.run(seek, { time: Math.max(0, leaves) });
      await bus.run(play, {});
    },
    [bus, selectBar, project],
  );
}
