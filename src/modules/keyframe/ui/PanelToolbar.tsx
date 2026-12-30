import { Layers, Maximize2, Minimize2, Route } from "lucide-react";
import { Fragment, useMemo, type ComponentProps } from "react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import { timelineRef, ToolbarAction, useTimelineScope } from "@/modules/timeline";
import { IconButton, ToolbarButton, ToolbarSeparator } from "@/ui";
import { keyframeConfig } from "../keyframe.config";
import { keyframeRef } from "../keyframe.ref";
import { KEY_ACTIONS } from "../keyframe.actions";
import type { PanelActions, ShownKeyAction } from "../keyframe.actions.types";
import type { PanelOwner } from "../keyframe.types";
import { actionShortcut } from "../logic/format";
import { allSmooth } from "../logic/smooth";
import { metNeeds } from "../logic/scope";
import { useOwnerOf } from "./owner.hook";

/** The actions with a button, in order, a thin line before each group. Show movement ends the last one. */
const TOOLBAR: readonly (readonly ShownKeyAction[])[] = [
  [KEY_ACTIONS.previous, KEY_ACTIONS.add, KEY_ACTIONS.next, KEY_ACTIONS.smooth],
  [KEY_ACTIONS.ease, KEY_ACTIONS.easeInto, KEY_ACTIONS.easeOutOf],
  [
    KEY_ACTIONS.cut,
    KEY_ACTIONS.copy,
    KEY_ACTIONS.paste,
    KEY_ACTIONS.remove,
    KEY_ACTIONS.duplicate,
    KEY_ACTIONS.fit,
  ],
];

interface ActionButtonProps extends Omit<
  ComponentProps<typeof ToolbarAction>,
  "label" | "children"
> {
  label: string;
  hint: string;
  /** As it reads ("Ctrl+C"). */
  shortcut?: string;
  /** Only the icon, on every page. */
  iconOnly?: boolean;
  /** For a switch: whether it is on. */
  pressed?: boolean;
}

/**
 * An action's button. Its tooltip is the hint; where only the icon shows (Sound), after the name,
 * unless the hint starts with it.
 */
function ActionButton({
  label,
  hint,
  shortcut,
  icon,
  iconOnly,
  pressed,
  ...rest
}: ActionButtonProps) {
  const says = shortcut ? `${hint} (${shortcut})` : hint;
  const button = {
    ...rest,
    "aria-label": label,
    "aria-pressed": pressed,
    ...(pressed && { className: "text-on" }),
  };
  const named = useTimelineScope() === "sound" && !says.startsWith(label);
  if (iconOnly) {
    return (
      <IconButton label={says} {...button} className="!h-7 !w-6">
        {icon}
      </IconButton>
    );
  }
  return (
    <ToolbarAction icon={icon} label={named ? `${label}: ${says}` : says} {...button}>
      {label}
    </ToolbarAction>
  );
}

/**
 * Under the divider: what the panel lists, the actions on its keys (`KEY_ACTIONS`), and giving the
 * tracks back or taking them. On the Sound page its actions are icons. Where it doesn't fit it scrolls
 * sideways in its own column, a plain wheel too (`usePanelScroll`), with Maximize always in view.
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
  const mode = useStore(view, (s) => s.mode);
  const selection = useStore(view, (s) => s.selection);
  const ownerOf = useOwnerOf();
  const has = metNeeds(rows, selection);
  const smooth = useMemo(
    () => mode === "curves" && allSmooth(ownerOf, selection),
    [mode, ownerOf, selection],
  );

  const maximize = (next: boolean) => {
    view.setState({ maximized: next });
    timeline.setTracksHidden(next);
  };

  return (
    <div
      data-own-wheel=""
      className="flex shrink-0 items-center gap-0.5 overflow-x-auto overflow-y-hidden border-b border-border-strong bg-muted pl-2 [scrollbar-width:none] [&_button]:-outline-offset-2"
      style={{ height: keyframeConfig.panel.toolbarHeight }}
    >
      <ToolbarButton
        icon={<Layers />}
        title="Which clips the panel lists"
        onClick={() => view.setState({ scope: scope === "all" ? "selected" : "all" })}
      >
        {scope === "all" ? "Showing: all animated" : "Showing: selected clips"}
      </ToolbarButton>
      {TOOLBAR.map((group) => (
        <Fragment key={group[0]!.id}>
          <ToolbarSeparator />
          {group
            .filter(({ view: only }) => !only || only === mode)
            .map((action) => (
              <ActionButton
                key={action.id}
                icon={<action.icon />}
                label={action.label}
                hint={action.hint}
                shortcut={actionShortcut(action)}
                iconOnly={action.jumps !== undefined}
                pressed={action === KEY_ACTIONS.smooth ? smooth : undefined}
                disabled={action.needs && !has[action.needs]}
                onClick={() => action.run(actions)}
              />
            ))}
        </Fragment>
      ))}
      <ActionButton
        icon={<Route />}
        label="Show movement"
        hint="Draw how the selected clip moves over the picture, with its keys to drag"
        pressed={motionPath}
        onClick={() => view.setState({ motionPath: !motionPath })}
      />
      <div className="min-w-3 flex-1" />
      {/* The padding is its own, not the bar's: what scrolls under it would show in the bar's. */}
      <div className="sticky right-0 flex shrink-0 items-center self-stretch bg-muted pr-2">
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
