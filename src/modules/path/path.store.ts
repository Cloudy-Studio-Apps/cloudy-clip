import { createStore } from "zustand/vanilla";
import type { InspectorApi } from "@/modules/inspector";
import { KEY_PATHS, type ProjectApi } from "@/modules/project";
import type { TimelineApi } from "@/modules/timeline";
import { pathConfig } from "./path.config";
import type { PathApi, PathUiState } from "./path.types";

/** The path module's API of one kernel: nothing selected, not drawing or picking. */
export function createPathApi(
  timeline: Pick<TimelineApi, "selectClip">,
  { store }: Pick<ProjectApi, "store">,
  { view }: Pick<InspectorApi, "view">,
): PathApi {
  const ui = createStore<PathUiState>(() => ({
    selected: null,
    selectedMark: null,
    selectedPoint: null,
    drawing: null,
    picking: null,
  }));
  return {
    ui,
    selectBar(clipId, markId = null) {
      const clip = store.getState().clips[clipId];
      const pathId = clip?.follow?.pathId;
      if (!pathId) return;
      // First: a new selection lets go of the bar (`keepBarSelection`).
      timeline.selectClip(clipId);
      ui.setState({ selected: { pathId, clipId }, selectedMark: markId, selectedPoint: null });
      // A sticker or a text opens on its own tab, where a press on its bar would seem to do nothing.
      view.setTab(clip.kind, pathConfig.section.tab);
    },
    letGoOfBar() {
      if (ui.getState().selected) ui.setState({ selected: null, selectedMark: null });
    },
  };
}

/**
 * Lets go of the selected bar when the timeline's selection changes, also to the bar's own clip (a
 * press on the clip), and of the bar or mark that is gone. Returns the unsubscribe.
 */
export function keepBarSelection(
  { ui, letGoOfBar }: PathApi,
  { view }: Pick<TimelineApi, "view">,
  { store }: Pick<ProjectApi, "store">,
): () => void {
  const offTimeline = view.subscribe((state, previous) => {
    if (state.selection !== previous.selection) letGoOfBar();
  });
  const offProject = store.subscribe((state) => {
    const { selected, selectedMark } = ui.getState();
    if (!selected) return;
    const clip = state.clips[selected.clipId];
    if (clip?.follow?.pathId !== selected.pathId) return letGoOfBar();
    const marks = clip.animation?.[KEY_PATHS.progress]?.keys.slice(1, -1) ?? [];
    if (selectedMark && !marks.some(({ id }) => id === selectedMark)) {
      ui.setState({ selectedMark: null });
    }
  });
  return () => {
    offTimeline();
    offProject();
  };
}
