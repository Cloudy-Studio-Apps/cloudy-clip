import {
  ClipboardPaste,
  Copy,
  Diamond,
  Layers,
  Maximize2,
  Minimize2,
  MousePointerSquareDashed,
  Route,
  ScanSearch,
  Spline,
} from "lucide-react";
import { useStore } from "zustand";
import { useKernel, useModule, report } from "@/core";
import { previewRef } from "@/modules/preview";
import { timelineRef, ToolbarAction } from "@/modules/timeline";
import { ToolbarButton } from "@/ui";
import { keyframeConfig } from "../keyframe.config";
import { keyframeRef } from "../keyframe.ref";
import { setEase } from "../keyframe.ease.commands";
import { setKeys } from "../keyframe.edit.commands";
import { allSmooth, smoothChanges } from "../logic/handles";
import type { PanelActions, PanelOwner } from "../keyframe.types";
import { useCurrentOwnerOf } from "./owner.hook";

/** The row Add key works on: the primary one when it is listed, else the first. */
function targetRow(rows: readonly PanelOwner[], primary: string | null) {
  const listed = rows.flatMap(({ owner, fields }) =>
    fields.map((field) => ({ ownerId: owner.id, path: field.path })),
  );
  return listed.find((row) => `${row.ownerId}:${row.path}` === primary) ?? listed[0];
}

/**
 * Under the divider: what the panel lists, adding a key, and giving the tracks back or taking them.
 * On the Sound page its actions are icons, and where it still doesn't fit it scrolls in its own
 * column, as the timeline's toolbar does, with Maximize always in view.
 */
export function PanelToolbar({
  rows,
  actions,
}: {
  rows: readonly PanelOwner[];
  actions: PanelActions;
}) {
  const { bus } = useKernel();
  const { playback } = useModule(previewRef);
  const timeline = useModule(timelineRef);
  const { view } = useModule(keyframeRef);
  const scope = useStore(view, (s) => s.scope);
  const primary = useStore(view, (s) => s.primary);
  const maximized = useStore(view, (s) => s.maximized);
  const motionPath = useStore(view, (s) => s.motionPath);
  const selectedCount = useStore(view, (s) => s.selection.length);
  const target = targetRow(rows, primary);
  const ownerOf = useCurrentOwnerOf();

  const smooth = () => {
    const selection = view.getState().selection;
    const changes = smoothChanges(ownerOf, selection, !allSmooth(ownerOf, selection));
    if (changes.length > 0) void bus.run(setEase, { changes }).then(report);
  };

  const maximize = (next: boolean) => {
    view.setState({ maximized: next });
    timeline.setTracksHidden(next);
  };

  return (
    <div
      data-own-wheel=""
      className="flex shrink-0 items-center gap-1 overflow-x-auto overflow-y-hidden border-b border-border-strong bg-muted px-2 [scrollbar-width:none] [&_button]:-outline-offset-2"
      style={{ height: keyframeConfig.panel.toolbarHeight }}
    >
      <ToolbarButton
        icon={<Layers />}
        title="Which clips the panel lists"
        onClick={() => view.setState({ scope: scope === "all" ? "selected" : "all" })}
      >
        {scope === "all" ? "Showing: all animated" : "Showing: selected clips"}
      </ToolbarButton>
      <ToolbarAction
        icon={<Diamond />}
        label="Add a key at the playhead on the highlighted row"
        disabled={!target}
        onClick={() =>
          target &&
          void bus.run(setKeys, {
            ownerId: target.ownerId,
            paths: [target.path],
            at: playback.getTime(),
          })
        }
      >
        Add key at playhead
      </ToolbarAction>
      <ToolbarAction
        icon={<Spline />}
        label="Smooth handles: turn the selected keys' linear segments into curves with handles, and keep the handles on both sides of each key in line"
        aria-label="Smooth handles"
        disabled={selectedCount === 0}
        onClick={smooth}
      >
        Smooth handles
      </ToolbarAction>
      <ToolbarAction
        icon={<Copy />}
        label="Copy the selected keys"
        disabled={selectedCount === 0}
        onClick={actions.copy}
      >
        Copy
      </ToolbarAction>
      <ToolbarAction
        icon={<ClipboardPaste />}
        label="Paste the copied keys at the playhead, onto the selected clips or volume lines"
        onClick={actions.paste}
      >
        Paste
      </ToolbarAction>
      <ToolbarAction
        icon={<MousePointerSquareDashed />}
        label="Select every key the panel lists"
        disabled={rows.length === 0}
        onClick={actions.selectAll}
      >
        Select all keys
      </ToolbarAction>
      <ToolbarAction
        icon={<ScanSearch />}
        label="Zoom the timeline to the listed clips"
        disabled={rows.length === 0}
        onClick={actions.fit}
      >
        Fit
      </ToolbarAction>
      <ToolbarAction
        icon={<Route />}
        label="Draw the selected clip's position path on the canvas, with its keys to drag"
        aria-pressed={motionPath}
        className={motionPath ? "text-on" : undefined}
        onClick={() => view.setState({ motionPath: !motionPath })}
      >
        Motion path
      </ToolbarAction>
      <div className="min-w-3 flex-1" />
      <div className="sticky right-0 bg-muted">
        <ToolbarButton
          icon={maximized ? <Minimize2 /> : <Maximize2 />}
          title={maximized ? "Show the tracks again" : "Give the panel the whole timeline area"}
          onClick={() => maximize(!maximized)}
        >
          {maximized ? "Restore tracks" : "Maximize"}
        </ToolbarButton>
      </div>
    </div>
  );
}
