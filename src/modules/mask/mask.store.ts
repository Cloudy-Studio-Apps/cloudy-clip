import { createStore } from "zustand/vanilla";
import type { PathApi } from "@/modules/path";
import type { MaskApi, MaskUiState } from "./mask.types";

/** The mask view state of one kernel: nothing selected, not drawing. */
export function createMaskUi() {
  return createStore<MaskUiState>(() => ({
    selectedMaskId: null,
    selectedPointId: null,
    drawing: null,
  }));
}

/**
 * Picking a mask, also the one selected already, lets go of a path's selected bar, so Delete takes the
 * mask. Returns the unsubscribe.
 */
export function holdOverBar(ui: MaskApi["ui"], path: Pick<PathApi, "letGoOfBar">): () => void {
  return ui.subscribe(({ selectedMaskId }) => {
    if (selectedMaskId !== null) path.letGoOfBar();
  });
}
