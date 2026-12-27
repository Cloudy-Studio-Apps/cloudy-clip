import { useMemo } from "react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import { animationRef } from "@/modules/animation";
import { projectRef, useOpenComposition } from "@/modules/project";
import { timelineRef, useTimelineScope } from "@/modules/timeline";
import { keyframeRef } from "../keyframe.ref";
import type { PanelOwner } from "../keyframe.types";
import { ownersInScope } from "../logic/scope";

/**
 * The owners the panel lists: the selected clips, or every animated owner of the open composition
 * with scope `all`. Only owners with keys, each with the fields that have them. In a sound-scope
 * timeline only owners of sound are listed, never a picture's.
 */
export function usePanelRows(): PanelOwner[] {
  const animation = useModule(animationRef);
  const { view } = useModule(keyframeRef);
  const timeline = useModule(timelineRef);
  const state = useStore(useModule(projectRef).store.api, (s) => s);
  const selection = useStore(timeline.view, (s) => s.selection);
  const scope = useStore(view, (s) => s.scope);
  const open = useOpenComposition();
  const timelineScope = useTimelineScope();

  return useMemo(() => {
    const owners =
      scope === "all"
        ? open
          ? animation.animated(state, open.id)
          : []
        : selection.flatMap((id) => animation.owner(state, id) ?? []);
    return ownersInScope(state, owners, timelineScope).flatMap((owner) => {
      const fields = owner.fields.filter((f) => owner.animation[f.path]);
      return fields.length ? [{ owner, fields }] : [];
    });
  }, [animation, state, selection, scope, open, timelineScope]);
}
