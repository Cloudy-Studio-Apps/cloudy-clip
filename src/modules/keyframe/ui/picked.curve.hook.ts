import { useMemo } from "react";
import { useStore } from "zustand";
import { deepEqual, useModule } from "@/core";
import { animationRef, type AnimationApi, type KeyRef } from "@/modules/animation";
import { projectRef, type KeyEase, type ProjectState } from "@/modules/project";
import { keyframeRef } from "../keyframe.ref";
import type { CurveList, OwnerOf, PickedCurve } from "../keyframe.types";
import { findKeys } from "../logic/picking";
import { selectedSegments } from "../logic/segments";
import { useCurves } from "./curves.hook";

/** Reads the picked curve of a selection, giving the same object for as long as it says the same. */
function curveReader(
  animation: AnimationApi,
  selection: readonly KeyRef[],
  nameOf: CurveList["nameOf"],
) {
  let last: PickedCurve | undefined;
  return (state: ProjectState): PickedCurve => {
    const ownerOf: OwnerOf = (id) => animation.owner(state, id);
    const segments = selectedSegments(ownerOf, selection);
    const eases = findKeys(ownerOf, segments).map(({ key }) => key.ease);
    const [first, ...rest] = new Set(eases.map((ease) => nameOf(ease)?.id ?? "custom"));
    // A part without a curve is linear.
    const [shape, ...others] = eases.map((ease): KeyEase => ease ?? { kind: "linear" });
    const next: PickedCurve = {
      segments,
      preset: first !== undefined && rest.length === 0 ? first : null,
      ease: others.every((other) => deepEqual(other, shape)) ? shape : undefined,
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
  const { view, curves } = useModule(keyframeRef);
  // A curve saved, renamed or contributed changes what the selection is called.
  const list = useCurves();
  const animation = useModule(animationRef);
  const selection = useStore(view, (s) => s.selection);
  const read = useMemo(
    () => curveReader(animation, selection, curves.nameOf),
    // `list` too: `nameOf` answers from it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [animation, selection, curves, list],
  );
  return useStore(useModule(projectRef).store.api, read);
}
