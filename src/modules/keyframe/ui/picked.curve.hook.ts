import { useMemo } from "react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import type { KeyRef } from "@/modules/animation";
import { presetOf, type EasePresetId } from "@/modules/project";
import { keyframeRef } from "../keyframe.ref";
import { findKeys } from "../logic/picking";
import { selectedSegments } from "../logic/segments";
import { useOwnerOf } from "./owner.hook";

/**
 * The segments the selection means, by their left keys, and the preset they all have: `"custom"` when it is
 * none of them, null when they differ or there are none. It follows the selection and the project.
 */
export function usePickedCurve(): {
  segments: readonly KeyRef[];
  preset: EasePresetId | "custom" | null;
} {
  const { view } = useModule(keyframeRef);
  const ownerOf = useOwnerOf();
  const selection = useStore(view, (s) => s.selection);
  return useMemo(() => {
    const segments = selectedSegments(ownerOf, selection);
    const [first, ...rest] = new Set(
      findKeys(ownerOf, segments).map(({ key }) => presetOf(key.ease)),
    );
    return { segments, preset: first !== undefined && rest.length === 0 ? first : null };
  }, [ownerOf, selection]);
}
