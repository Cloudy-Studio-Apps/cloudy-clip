import { useStore } from "zustand";
import { useModule } from "@/core";
import { projectRef, useOpenComposition, type Clip, type MotionPath } from "@/modules/project";
import { selectionSubject, timelineRef } from "@/modules/timeline";
import { pathRef } from "../path.ref";

/**
 * The clip whose path shows on the canvas, with that path: the one of the bar selected on the timeline,
 * else the one selected (with its linked sound, if any). Only a path of the open composition, and none
 * while drawing one.
 */
export function useShownPath(): { clip: Clip; path: MotionPath } | null {
  const { ui } = useModule(pathRef);
  const project = useModule(projectRef).store.api;
  const picked = useStore(ui, (s) => s.selected?.clipId);
  const drawing = useStore(ui, (s) => s.drawing !== null);
  const selection = useStore(useModule(timelineRef).view, (s) => s.selection);
  const open = useOpenComposition()?.id;
  const clip = useStore(project, (s) => {
    if (picked) return s.clips[picked];
    if (!selectionSubject(s, selection)) return undefined;
    return selection.map((id) => s.clips[id]).find((one) => one?.follow?.pathId);
  });
  const path = useStore(project, (s) => s.paths?.[clip?.follow?.pathId ?? ""]);
  return clip && path && path.compositionId === open && !drawing ? { clip, path } : null;
}
