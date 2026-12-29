import { createContext, useCallback, useContext } from "react";
import { isShortcut, useModule, type TimelineScopeName } from "@/core";
import { timelineRef } from "../timeline.ref";

const ScopeContext = createContext<TimelineScopeName>("all");

/** Provided by `TimelinePanel`: everything inside it reads the panel's scope with `useTimelineScope`. */
export const TimelineScopeProvider = ScopeContext.Provider;

/** The scope of the timeline panel this component sits in (`"all"` outside one). */
export function useTimelineScope(): TimelineScopeName {
  return useContext(ScopeContext);
}

/**
 * Tells whether a key press is for what is selected here: a shortcut (`isShortcut`) with this
 * component's timeline on the active page. The editor stays mounted under the other pages, so its
 * listeners on `window` or `document` ask this first; outside a timeline panel (the canvas) it is
 * the editor's. A key held down counts only with `repeats`.
 */
export function useOwnShortcut(): (event: KeyboardEvent, repeats?: boolean) => boolean {
  const timeline = useModule(timelineRef);
  const scope = useTimelineScope();
  return useCallback(
    (event, repeats) => isShortcut(event, repeats) && timeline.activeScope() === scope,
    [timeline, scope],
  );
}
