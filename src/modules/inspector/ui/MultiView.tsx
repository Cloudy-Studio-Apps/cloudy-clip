import { Layers } from "lucide-react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import { elementRef } from "@/modules/element";
import { projectRef, type ClipId } from "@/modules/project";
import { inspectorRef } from "../inspector.ref";
import { InspectorHeader } from "./InspectorHeader";
import { InspectorSection } from "./InspectorSection";
import { InspectorTabs } from "./InspectorTabs";
import { SEVERAL, useSeveralPanel } from "./several.panel.hook";
import { TabBody } from "./TabBody";

/** Several clips selected: what can be done with all of them at once, and which ones they are. */
export function MultiView({ clipIds }: { clipIds: readonly ClipId[] }) {
  const project = useModule(projectRef).store;
  const clips = useStore(project.api, (s) => s.clips);
  const tracks = useStore(project.api, (s) => s.tracks);
  // Media names come from the project's media.
  useStore(project.api, (s) => s.media);
  const elements = useModule(elementRef);
  const view = useModule(inspectorRef).view;
  const panel = useSeveralPanel(clipIds);

  const names = (
    <ul className="m-0 list-none">
      {clipIds.map((id) => {
        const clip = clips[id];
        const name = !clip
          ? "Missing clip"
          : (elements.get(clip.kind)?.definition.display(clip, {
              project: project.getState(),
              track: tracks[clip.trackId],
            }).label ?? clip.kind);
        return (
          <li key={id} className="truncate px-1.5 py-1 text-sm text-muted-foreground">
            {name}
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      <InspectorHeader
        badge={<Layers />}
        title={`${clipIds.length} clips selected`}
        subtitle="Split and Delete apply to all of them"
      />
      {panel.tabs.length > 0 && (
        <InspectorTabs
          tabs={panel.tabs}
          active={panel.active}
          onPick={(id) => view.setTab(SEVERAL, id)}
        />
      )}
      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
        {panel.entries.map((entry) => (
          <TabBody key={entry.key} context={entry.context} entries={[entry]} />
        ))}
        {panel.entries.length > 0 ? (
          <InspectorSection title="Clips" foldKey="several.clips">
            {names}
          </InspectorSection>
        ) : (
          <div className="p-2">{names}</div>
        )}
      </div>
    </>
  );
}
