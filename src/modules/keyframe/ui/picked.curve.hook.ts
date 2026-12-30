import { useMemo } from "react";
import { useStore } from "zustand";
import { deepEqual, useModule } from "@/core";
import { animationRef, type AnimationApi, type KeyRef } from "@/modules/animation";
import { presetOf, projectRef, type ProjectState } from "@/modules/project";
import { keyframeRef } from "../keyframe.ref";
import type { OwnerOf, PickedCurve } from "../keyframe.types";
import { findKeys } from "../logic/picking";
import { selectedSegments } from "../logic/segments";

/** Reads the picked curve of a selection, giving the same object for as long as it says the same. */
function curveReader(animation: AnimationApi, selection: readonly KeyRef[]) {
  let last: PickedCurve | undefined;
  return (state: ProjectState): PickedCurve => {
    const ownerOf: OwnerOf = (id) => animation.owner(state, id);
    const segments = selectedSegments(ownerOf, selection);
    const eases = findKeys(ownerOf, segments).map(({ key }) => key.ease);
    const [first, ...rest] = new Set(eases.map(presetOf));
    const next: PickedCurve = {
      segments,
      preset: first !== undefined && rest.length === 0 ? first : null,
      ease: eases.length === 1 ? eases[0] : undefined,
    };
    if (!last || !deepEqual(last, next)) last = next;
    return last;
  };
}

/**
 * What the selection means for the curves. It follows the project, and renders only when its answer
 * changes.
 */
export function usePickedCurve(): PickedCurve {
  const { view } = useModule(keyframeRef);
  const animation = useModule(animationRef);
  const selection = useStore(view, (s) => s.selection);
  const read = useMemo(() => curveReader(animation, selection), [animation, selection]);
  return useStore(useModule(projectRef).store.api, read);
}
