import { useMemo } from "react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import type { InspectorContext } from "@/modules/inspector";
import { projectRef, type Clip } from "@/modules/project";
import { timelineRef } from "@/modules/timeline";
import { kineticRef } from "../kinetic.ref";

/** The text clips the section is about: the selected ones, the panel's own when none is. */
export function useTextClips({ clip }: InspectorContext): readonly Clip[] {
  const { supported } = useModule(kineticRef);
  const clips = useStore(useModule(projectRef).store.api, (s) => s.clips);
  const selection = useStore(useModule(timelineRef).view, (s) => s.selection);
  return useMemo(() => {
    const selected = selection.flatMap((id) => clips[id] ?? []);
    return (selected.length > 0 ? selected : [clip]).filter(supported);
  }, [clip, clips, selection, supported]);
}
