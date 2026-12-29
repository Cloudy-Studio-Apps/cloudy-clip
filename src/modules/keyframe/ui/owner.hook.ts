import { useCallback, useEffect, useRef } from "react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import { animationRef, type KeyOwner } from "@/modules/animation";
import { elementRef } from "@/modules/element";
import { projectRef, type ProjectState } from "@/modules/project";
import type { OwnerOf } from "../keyframe.types";

/** Finds owners in the current project; a new function each time the project changes. */
export function useOwnerOf(): OwnerOf {
  const animation = useModule(animationRef);
  const state = useStore(useModule(projectRef).store.api, (s) => s);
  return useCallback((id: string) => animation.owner(state, id), [animation, state]);
}

/** Finds owners in the project as it is when asked: for gestures and actions. */
export function useCurrentOwnerOf(): OwnerOf {
  const animation = useModule(animationRef);
  const project = useModule(projectRef).store;
  return useCallback((id: string) => animation.owner(project.getState(), id), [animation, project]);
}

/** An owner's name and icon. A clip takes its element's: a linked picture and sound share a name. */
export function useOwnerDisplay(owner: KeyOwner) {
  const elements = useModule(elementRef);
  const { api } = useModule(projectRef).store;
  const display = (s: ProjectState) => {
    const clip = s.clips[owner.id];
    if (!clip) return undefined;
    const context = { project: s, track: s.tracks[clip.trackId] };
    return elements.get(clip.kind)?.definition.display(clip, context);
  };
  const name = useStore(api, (s) => display(s)?.label ?? owner.label ?? owner.kind);
  const icon = useStore(api, (s) => display(s)?.icon);
  return { name, icon };
}

/**
 * The owner with this id, rendering again only when it can have changed. It relies on a clip's owner
 * and fields being built from the clip, its track, its composition (frame, format defaults) and its
 * media (`canChangeSpeed`), all compared by reference; a target that reads anything else of the
 * project needs it added here. An owner that isn't a clip follows every change.
 */
export function useOwner(id: string): KeyOwner | undefined {
  const animation = useModule(animationRef);
  const { api } = useModule(projectRef).store;
  const seen = useRef(api.getState());
  const state = useStore(api, (s) => {
    const was = seen.current;
    const clip = s.clips[id];
    const track = clip && s.tracks[clip.trackId];
    const same =
      track &&
      clip === was.clips[id] &&
      track === was.tracks[clip.trackId] &&
      s.compositions[track.compositionId] === was.compositions[track.compositionId] &&
      (clip.mediaId === undefined || s.media[clip.mediaId] === was.media[clip.mediaId]);
    return same ? was : s;
  });
  useEffect(() => {
    seen.current = state;
  }, [state]);
  return animation.owner(state, id);
}
