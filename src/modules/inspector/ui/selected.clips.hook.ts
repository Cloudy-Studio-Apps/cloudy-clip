import { useMemo } from "react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import { projectRef, type Clip, type ProjectState } from "@/modules/project";
import { timelineRef } from "@/modules/timeline";
import type { InspectorContext } from "../inspector.types";

/**
 * The clips a section of several is about: the selected ones `accepts` takes, the panel's own (and its
 * partner) when none is selected. `accepts` must be stable.
 */
export function useSelectedClips(
  { clip, partner }: InspectorContext,
  accepts: (clip: Clip, state: ProjectState) => boolean,
): readonly Clip[] {
  const state = useStore(useModule(projectRef).store.api, (s) => s);
  const selection = useStore(useModule(timelineRef).view, (s) => s.selection);
  return useMemo(() => {
    const selected = selection.flatMap((id) => state.clips[id] ?? []);
    const own = selected.length > 0 ? selected : [clip, ...(partner ? [partner.clip] : [])];
    return own.filter((one) => accepts(one, state));
  }, [accepts, clip, partner, selection, state]);
}
