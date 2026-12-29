import { useMemo } from "react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import { animationRef } from "@/modules/animation";
import { projectRef, useOpenComposition } from "@/modules/project";
import { timelineRef, useTimelineScope } from "@/modules/timeline";
import { keyframeRef } from "../keyframe.ref";
import type { PanelOwner } from "../keyframe.types";
import { listedOwners } from "../logic/scope";

/** The owners the panel lists (`listedOwners`), from the stores. */
export function usePanelRows(): PanelOwner[] {
  const animation = useModule(animationRef);
  const { view } = useModule(keyframeRef);
  const timeline = useModule(timelineRef);
  const state = useStore(useModule(projectRef).store.api, (s) => s);
  const selection = useStore(timeline.view, (s) => s.selection);
  const scope = useStore(view, (s) => s.scope);
  const open = useOpenComposition()?.id;
  const timelineScope = useTimelineScope();

  return useMemo(
    () => listedOwners({ state, animation, scope, selection, open, timelineScope }),
    [animation, state, selection, scope, open, timelineScope],
  );
}
