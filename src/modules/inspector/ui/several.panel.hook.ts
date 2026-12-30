import { useMemo } from "react";
import { useStore } from "zustand";
import { useModule, usePoint } from "@/core";
import { partnersOf, projectRef, type ClipId } from "@/modules/project";
import { inspectorSections, inspectorTabs } from "../inspector.points";
import { inspectorRef } from "../inspector.ref";
import type { InspectorContext, SeveralEntry, TabState } from "../inspector.types";
import { pickTab, sectionTab, tabStates } from "../logic/tabs";

/** What the view state calls the panel of several clips, among the clip kinds. */
export const SEVERAL = "several";

/**
 * What the panel of several clips shows: the contributed sections that take several (`several`) and apply
 * to one of them, by tab. No tabs when there is none.
 */
export function useSeveralPanel(clipIds: readonly ClipId[]): {
  tabs: TabState[];
  active: string | undefined;
  entries: SeveralEntry[];
} {
  const state = useStore(useModule(projectRef).store.api, (s) => s);
  const tabs = usePoint(inspectorTabs);
  const contributed = usePoint(inspectorSections);
  const remembered = useStore(useModule(inspectorRef).view.store, (s) => s.tabs[SEVERAL]);

  const entries = useMemo(() => {
    const member = (id: ClipId) => {
      const clip = state.clips[id];
      const track = clip && state.tracks[clip.trackId];
      return clip && track ? { clip, track } : undefined;
    };
    const contexts = clipIds.flatMap((id): InspectorContext[] => {
      const own = member(id);
      const partnerId = own && partnersOf(state, id)[0]?.id;
      const partner = partnerId === undefined ? undefined : member(partnerId);
      return own ? [{ ...own, ...(partner && { partner }) }] : [];
    });
    return contributed.flatMap((item): SeveralEntry[] => {
      const tab = sectionTab(item.tab, tabs);
      const context = contexts.find((one) => item.appliesTo?.(one, state) ?? true);
      return item.several && tab !== undefined && context
        ? [{ type: "section", key: item.id, order: item.order, item, tab, context }]
        : [];
    });
  }, [clipIds, contributed, state, tabs]);

  if (entries.length === 0) return { tabs: [], active: undefined, entries };
  const states = tabStates(tabs, new Set(entries.map(({ tab }) => tab)));
  const active = pickTab(states, remembered);
  return {
    tabs: states,
    active,
    entries: entries.filter(({ tab }) => tab === active).sort((a, b) => a.order - b.order),
  };
}
