import { Film, Music, Scissors, Trash, Unlink } from "lucide-react";
import { Fragment, useMemo } from "react";
import { useStore } from "zustand";
import { ErrorBoundary, LOCAL_ACTOR, useKernel, useModule, usePoint } from "@/core";
import { previewRef } from "@/modules/preview";
import { partnersOf, projectRef } from "@/modules/project";
import { ToolbarButton, ToolbarSeparator } from "@/ui";
import { clipInScope, inScope, kindInScope } from "../logic/scope";
import { playheadSplit } from "../logic/split";
import { timelineConfig } from "../timeline.config";
import { timelineTools } from "../timeline.points";
import { timelineRef } from "../timeline.ref";
import { addTrack, deleteClips, splitAt, unlinkClips } from "../timeline.commands";
import { PegBar } from "./PegBar";
import { useTimelineScope } from "./scope.hook";
import { ToolbarAction } from "./ToolbarAction";
import { ZoomSlider } from "./ZoomSlider";

/**
 * Edit actions and zoom, with the tools modules add at the start and at the end (`slot`). Every
 * button runs a command, exactly like shortcuts and agents.
 */
export function TimelineToolbar() {
  const { playback } = useModule(previewRef);
  const timeline = useModule(timelineRef);
  const { bus } = useKernel();
  const tools = usePoint(timelineTools);
  const scope = useTimelineScope();
  const [start, split, end] = useMemo(() => {
    const ordered = tools.filter((tool) => inScope(tool, scope)).sort((a, b) => a.order - b.order);
    return [
      ordered.filter((tool) => (tool.slot ?? "start") === "start"),
      ordered.filter((tool) => tool.slot === "split"),
      ordered.filter((tool) => tool.slot === "end"),
    ];
  }, [tools, scope]);
  const { store: projectStore, view: compositions } = useModule(projectRef);
  const selection = useStore(timeline.view, (s) => s.selection);
  const canUnlink = useStore(useModule(projectRef).store.api, (s) =>
    selection.some((id) => partnersOf(s, id).length > 0),
  );

  return (
    <div
      className="relative flex shrink-0 items-center gap-1 overflow-x-auto border-b border-border-strong bg-muted px-2 [scrollbar-width:none]"
      style={{ height: timelineConfig.rows.toolbar }}
    >
      <div className="flex shrink-0 items-center gap-0.5">
        {start.length > 0 && (
          <>
            {start.map(({ id, component: Tool }) => (
              <ErrorBoundary key={id} name={id}>
                <Tool />
              </ErrorBoundary>
            ))}
            <ToolbarSeparator />
          </>
        )}
        <ToolbarAction
          icon={<Scissors />}
          label="Split at playhead (S)"
          onClick={() => {
            const input = playheadSplit(
              projectStore.getState(),
              playback.getTime(),
              selection,
              scope,
              compositions.openFor(LOCAL_ACTOR),
            );
            if (input) void bus.run(splitAt, input);
          }}
        >
          Split
        </ToolbarAction>
        {split.map(({ id, component: Tool }) => (
          <ErrorBoundary key={id} name={id}>
            <Tool />
          </ErrorBoundary>
        ))}
        <ToolbarAction
          icon={<Trash />}
          label="Delete selected (Delete)"
          disabled={selection.length === 0}
          onClick={() => {
            // The selection is shared with the Edit page: the Subtitles page deletes cues only.
            const { clips } = projectStore.api.getState();
            const clipIds =
              scope === "subtitle"
                ? selection.filter((id) => clips[id] !== undefined && clipInScope(clips[id], scope))
                : selection;
            if (clipIds.length === 0) return;
            void bus.run(deleteClips, { clipIds, soundOnly: scope === "sound" });
          }}
        >
          Delete
        </ToolbarAction>
        {scope === "all" && (
          <ToolbarButton
            icon={<Unlink />}
            title="Unlink picture and sound"
            disabled={!canUnlink}
            onClick={() => void bus.run(unlinkClips, { clipIds: selection })}
          >
            Unlink
          </ToolbarButton>
        )}
        <ToolbarSeparator />
        {kindInScope("video", scope) && (
          <ToolbarButton
            icon={<Film />}
            title="Add video track"
            onClick={() => void bus.run(addTrack, { kind: "video" })}
          >
            Video track
          </ToolbarButton>
        )}
        <ToolbarAction
          icon={<Music />}
          label="Add audio track"
          onClick={() => void bus.run(addTrack, { kind: "audio" })}
        >
          Audio track
        </ToolbarAction>
      </div>
      <div className="@container relative min-w-3 flex-1 self-stretch">
        <PegBar />
      </div>
      {end.map(({ id, component: Tool }) => (
        <Fragment key={id}>
          <ErrorBoundary name={id}>
            <Tool />
          </ErrorBoundary>
          <ToolbarSeparator />
        </Fragment>
      ))}
      <ZoomSlider />
    </div>
  );
}
