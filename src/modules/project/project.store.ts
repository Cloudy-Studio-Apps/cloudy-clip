import { createPatchableStore } from "@/core";
import { projectPolicy } from "./logic/fields";
import type { ProjectState } from "./project.types";

/** A fresh project: nothing yet. The first composition comes from a drop or the dialog. */
export function createEmptyProject(): ProjectState {
  return {
    compositions: {},
    compositionOrder: [],
    mainCompositionId: null,
    media: {},
    mediaOrder: [],
    bins: {},
    binOrder: [],
    solids: {},
    solidOrder: [],
    tracks: {},
    clips: {},
    junctions: {},
    markers: {},
  };
}

/** Creates the project document of one kernel. */
export function createProjectStore(initial: ProjectState = createEmptyProject()) {
  return createPatchableStore<ProjectState>("project", initial, projectPolicy);
}
