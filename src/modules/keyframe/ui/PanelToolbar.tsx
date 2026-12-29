import { Layers, Maximize2, Minimize2, Route } from "lucide-react";
import type { ComponentProps } from "react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import { timelineRef, ToolbarAction, useTimelineScope } from "@/modules/timeline";
import { ToolbarButton } from "@/ui";
import { keyframeConfig } from "../keyframe.config";
import { keyframeRef } from "../keyframe.ref";
import { KEY_ACTIONS } from "../keyframe.actions";
import type { KeyActionSpec, PanelActions } from "../keyframe.actions.types";
import type { PanelOwner } from "../keyframe.types";
import { actionShortcut } from "../logic/format";

/** The actions with a button, in order. */
const TOOLBAR: readonly KeyActionSpec[] = [
  KEY_ACTIONS.add,
  KEY_ACTIONS.smooth,
  KEY_ACTIONS.ease,
  KEY_ACTIONS.easeInto,
  KEY_ACTIONS.easeOutOf,
  KEY_ACTIONS.copy,
  KEY_ACTIONS.paste,
  KEY_ACTIONS.selectAll,
  KEY_ACTIONS.fit,
];

interface ActionButtonProps extends Omit<
  ComponentProps<typeof ToolbarAction>,
  "label" | "children"
> {
  label: string;
  hint: string;
  /** As it reads ("Ctrl+C"). */
  shortcut?: string;
}

/**
 * An action's button. Its tooltip is the hint; where only the icon shows (Sound), after the name,
 * unless the hint starts with it.
 */
function ActionButton({ label, hint, shortcut, ...button }: ActionButtonProps) {
  const says = shortcut ? `${hint} (${shortcut})` : hint;
  const named = useTimelineScope() === "sound" && !says.startsWith(label);
  return (
    <ToolbarAction label={named ? `${label}: ${says}` : says} aria-label={label} {...button}>
      {label}
    </ToolbarAction>
  );
}

/**
 * Under the divider: what the panel lists, the actions on its keys (`KEY_ACTIONS`), and giving the
 * tracks back or taking them. On the Sound page its actions are icons, and where it still doesn't
 * fit it scrolls in its own column, as the timeline's toolbar does, with Maximize always in view.
 */
export function PanelToolbar({
  rows,
  actions,
}: {
  rows: readonly PanelOwner[];
  actions: PanelActions;
}) {
  const timeline = useModule(timelineRef);
  const { view } = useModule(keyframeRef);
  const scope = useStore(view, (s) => s.scope);
  const maximized = useStore(view, (s) => s.maximized);
  const motionPath = useStore(view, (s) => s.motionPath);
  const has = {
    selection: useStore(view, (s) => s.selection.length > 0),
    rows: rows.some(({ fields }) => fields.length > 0),
    listed: rows.length > 0,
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
      {TOOLBAR.map((action) => (
        <ActionButton
          key={action.id}
          icon={<action.icon />}
          label={action.label}
          hint={action.hint}
          shortcut={actionShortcut(action)}
          disabled={action.needs && !has[action.needs]}
          onClick={() => action.run(actions)}
        />
      ))}
      <ActionButton
        icon={<Route />}
        label="Show movement"
        hint="Draw how the selected clip moves over the picture, with its keys to drag"
        aria-pressed={motionPath}
        className={motionPath ? "text-on" : undefined}
        onClick={() => view.setState({ motionPath: !motionPath })}
      />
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
