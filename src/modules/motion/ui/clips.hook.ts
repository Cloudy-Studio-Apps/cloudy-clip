import { useCallback, useMemo } from "react";
import { useModule } from "@/core";
import { useSelectedClips, type InspectorContext } from "@/modules/inspector";
import type { Clip, ProjectState } from "@/modules/project";
import { withoutHeld } from "../logic/held";
import { motionRef } from "../motion.ref";

/** The clips the tab is about: the selected ones that can have motion, the panel's own when none is. */
export function useMotionClips(context: InspectorContext): readonly Clip[] {
  const { supported } = useModule(motionRef);
  const accepts = useCallback(
    (clip: Clip, state: ProjectState) => supported(state, clip),
    [supported],
  );
  const clips = useSelectedClips(context, accepts);
  return useMemo(() => clips.map(withoutHeld), [clips]);
}
