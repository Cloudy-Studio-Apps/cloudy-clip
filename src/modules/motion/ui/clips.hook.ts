import { useMemo } from "react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import type { InspectorContext } from "@/modules/inspector";
import { projectRef, type Clip } from "@/modules/project";
import { timelineRef } from "@/modules/timeline";
import { withoutHeld } from "../logic/held";
import { motionRef } from "../motion.ref";

/** The clips the tab is about: the selected ones that can have motion, the panel's own when none is. */
export function useMotionClips({ clip, partner }: InspectorContext): readonly Clip[] {
  const { supported } = useModule(motionRef);
  const state = useStore(useModule(projectRef).store.api, (s) => s);
  const selection = useStore(useModule(timelineRef).view, (s) => s.selection);
  return useMemo(() => {
    const selected = selection.flatMap((id) => state.clips[id] ?? []);
    const own = selected.length > 0 ? selected : [clip, ...(partner ? [partner.clip] : [])];
    return own.filter((one) => supported(state, one)).map(withoutHeld);
  }, [clip, partner, selection, state, supported]);
}
