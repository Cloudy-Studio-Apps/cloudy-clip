import { Spline, Unlink } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import { MICROS_PER_SECOND, useKernel, useModule } from "@/core";
import {
  FieldRow,
  InspectorSection,
  inspectorRef,
  type SectionLayoutProps,
} from "@/modules/inspector";
import { previewRef } from "@/modules/preview";
import { projectRef } from "@/modules/project";
import { Button, Popover } from "@/ui";
import { tripSpan } from "../logic/followers";
import { travelersOf } from "../logic/spacing";
import { pathConfig } from "../path.config";
import { detachPath } from "../path.follow.commands";
import { pathRef } from "../path.ref";
import { DelayRow } from "./DelayRow";
import { PathMenu } from "./PathMenu";
import { PathName } from "./PathName";
import { RepeatRow } from "./RepeatRow";
import { TripChoices } from "./TripChoices";
import { WhoFollows } from "./WhoFollows";

/**
 * The `path` section of the inspector: everything about the clip's path, or the button that puts it
 * on one. Selecting the clip's bar brings it into view.
 */
export function PathSection({ section, clip: subject, renderItem, foldKey }: SectionLayoutProps) {
  const { bus } = useKernel();
  const { ui } = useModule(pathRef);
  const { view } = useModule(inspectorRef);
  const { playback } = useModule(previewRef);
  const state = useStore(useModule(projectRef).store.api);
  const [menu, setMenu] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const barSelected = useStore(ui, (s) => s.selected?.clipId === subject.id);

  useEffect(() => {
    if (!barSelected) return;
    if (view.store.getState().folded.includes(foldKey)) view.toggleFold(foldKey);
    // A frame later: an unfolded section has its height by then.
    const frame = requestAnimationFrame(() => root.current?.scrollIntoView({ block: "nearest" }));
    return () => cancelAnimationFrame(frame);
  }, [barSelected, subject.id, view, foldKey]);

  const clip = state.clips[subject.id];
  const path = state.paths?.[clip?.follow?.pathId ?? ""];
  if (!clip) return null;
  const trip = tripSpan(clip);
  const lasts = trip
    ? `${((trip.arrives - trip.leaves) / MICROS_PER_SECOND).toFixed(pathConfig.section.decimals)} s`
    : "—";

  return (
    <div ref={root}>
      <InspectorSection title={section.title} foldKey={foldKey}>
        {!path ? (
          <>
            <p className="text-xs text-muted-foreground">This clip stays where you put it.</p>
            <Popover
              side="left"
              open={menu}
              onOpenChange={setMenu}
              trigger={
                <Button>
                  <Spline aria-hidden className="size-3.5" />
                  Move along a path
                </Button>
              }
            >
              <PathMenu clipId={clip.id} onClose={() => setMenu(false)} />
            </Popover>
          </>
        ) : (
          <>
            <PathName key={`name:${path.id}`} pathId={path.id} name={path.name} />
            <WhoFollows clipId={clip.id} pathId={path.id} />
            {travelersOf(state, path).length > 1 && (
              <DelayRow key={`delay:${path.id}`} pathId={path.id} />
            )}
            <FieldRow label="Lasts">
              <span title="As long as its bar" className="font-mono text-xs">
                {lasts}
              </span>
            </FieldRow>
            <TripChoices clipId={clip.id} side="leave" />
            <TripChoices clipId={clip.id} side="arrive" />
            <RepeatRow clipId={clip.id} />
            {section.items.map(renderItem)}
            <Button
              variant="secondary"
              onClick={() =>
                void bus.run(detachPath, { clipIds: [clip.id], at: playback.getTime() })
              }
            >
              <Unlink aria-hidden className="size-3.5" />
              Stop following
            </Button>
          </>
        )}
      </InspectorSection>
    </div>
  );
}
