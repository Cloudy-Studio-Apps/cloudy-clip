import { useMemo } from "react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import { animationRef, type KeyRef } from "@/modules/animation";
import { presetOf, projectRef, type EasePresetId } from "@/modules/project";
import { keyframeRef } from "../keyframe.ref";
import type { OwnerOf } from "../keyframe.types";
import { findKeys, parseRef, refId } from "../logic/picking";
import { selectedSegments } from "../logic/segments";

/**
 * The segments the selection means, by their left keys, and the preset they all have: `"custom"` when it is
 * none of them, null when they differ or there are none. It follows the selection and the project, and
 * renders for a change of the project only when one of the two is another.
 */
export function usePickedCurve(): {
  segments: readonly KeyRef[];
  preset: EasePresetId | "custom" | null;
} {
  const { view } = useModule(keyframeRef);
  const animation = useModule(animationRef);
  const selection = useStore(view, (s) => s.selection);
  // As text, which is the same for the same answer.
  const presets = useStore(useModule(projectRef).store.api, (state) => {
    const ownerOf: OwnerOf = (id) => animation.owner(state, id);
    const found = findKeys(ownerOf, selectedSegments(ownerOf, selection));
    return found.map(({ ref, key }) => `${presetOf(key.ease)}\n${refId(ref)}`).join("\n");
  });
  return useMemo(() => {
    const parts = presets === "" ? [] : presets.split("\n");
    const segments = parts.flatMap((part, i) => (i % 2 === 1 ? (parseRef(part) ?? []) : []));
    const [first, ...rest] = new Set(parts.filter((_, i) => i % 2 === 0));
    const shared = first !== undefined && rest.length === 0;
    return { segments, preset: shared ? (first as EasePresetId | "custom") : null };
  }, [presets]);
}
