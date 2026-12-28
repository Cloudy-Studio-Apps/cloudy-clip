import { createStore } from "zustand/vanilla";
import { KEY_PATHS, type ProjectApi } from "@/modules/project";
import type { TimelineApi } from "@/modules/timeline";
import type { PathApi, PathUiState } from "./path.types";

/** The path view state of one kernel: nothing selected, not drawing. */
export function createPathUi() {
  return createStore<PathUiState>(() => ({
    selected: null,
    selectedMark: null,
    selectedPoint: null,
    drawing: null,
  }));
}

/**
 * Lets go of the selected bar when the timeline's selection changes, also to the bar's own clip (a
 * press on the clip), and of the bar or mark that is gone. Returns the unsubscribe.
 */
export function keepBarSelection(
  ui: PathApi["ui"],
  { view }: Pick<TimelineApi, "view">,
  { store }: Pick<ProjectApi, "store">,
): () => void {
  const letGo = () => ui.setState({ selected: null, selectedMark: null });
  const offTimeline = view.subscribe((state, previous) => {
    if (ui.getState().selected && state.selection !== previous.selection) letGo();
  });
  const offProject = store.subscribe((state) => {
    const { selected, selectedMark } = ui.getState();
    if (!selected) return;
    const clip = state.clips[selected.clipId];
    if (clip?.follow?.pathId !== selected.pathId) return letGo();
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
