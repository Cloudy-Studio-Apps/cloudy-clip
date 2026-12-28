import { useMemo, useRef } from "react";
import { useStore } from "zustand";
import { clamp, useModule } from "@/core";
import { cn, ContextMenu, startDrag } from "@/ui";
import { keyframeConfig } from "../keyframe.config";
import { keyframeRef } from "../keyframe.ref";
import { refId } from "../logic/picking";
import { OwnerGroup } from "./OwnerGroup";
import { CurveGraph } from "./CurveGraph";
import { PanelPlayhead } from "./PanelPlayhead";
import { PanelToolbar } from "./PanelToolbar";
import { PresetStrip } from "./PresetStrip";
import { StretchBracket } from "./StretchBracket";
import { useKeyMenus } from "./key.menu.hook";
import { usePanelActions } from "./panel.actions.hook";
import { usePanelKeys, usePanelSelection } from "./panel.keys.hook";
import { usePanelRows } from "./panel.rows.hook";
import { usePanelScroll, usePanelWindow } from "./panel.scroll.hook";

/** The dock under the tracks: every listed owner of keys, with its keys, on the timeline's own scale. Nothing in Normal. */
export function KeyPanel() {
  const mode = useStore(useModule(keyframeRef).view, (s) => s.mode);
  return mode === "normal" ? null : <OpenPanel />;
}

function OpenPanel() {
  const { view } = useModule(keyframeRef);
  const root = useRef<HTMLDivElement>(null);
  const maximized = useStore(view, (s) => s.maximized);
  const panelHeight = useStore(view, (s) => s.panelHeight);
  const scope = useStore(view, (s) => s.scope);
  const curves = useStore(view, (s) => s.mode) === "curves";
  const selection = useStore(view, (s) => s.selection);
  const menus = useKeyMenus();
  const rows = usePanelRows();
  const scale = usePanelWindow(root);
  usePanelScroll(root);
  const actions = usePanelActions(rows, root);
  usePanelKeys(root, actions);
  usePanelSelection(rows);
  const selectedIds = useMemo(() => new Set(selection.map(refId)), [selection]);

  const yields = !maximized && panelHeight === null;
  const { height: firstHeight, firstMinHeight } = keyframeConfig.panel;
  const style = maximized
    ? undefined
    : panelHeight === null
      ? { height: firstHeight, minHeight: firstMinHeight }
      : { height: panelHeight };

  // The divider moves the panel's height in the DOM and writes it once, on release.
  const drag = (down: React.PointerEvent<HTMLDivElement>) => {
    const panel = root.current;
    if (!panel) return;
    down.preventDefault();
    const handle = down.currentTarget;
    handle.setPointerCapture(down.pointerId);
    const startHeight = panel.offsetHeight;
    const most = Math.max(
      keyframeConfig.panel.minHeight,
      (panel.parentElement?.clientHeight ?? startHeight) - keyframeConfig.panel.keepAbove,
    );
    // Unset until the press moves far enough to be a drag: a click keeps the height as it was.
    let height: number | undefined;
    const commit = () => {
      if (height !== undefined) view.setState({ panelHeight: height });
    };
    startDrag({
      event: down,
      onMove(_dx, dy) {
        height = Math.round(clamp(startHeight - dy, keyframeConfig.panel.minHeight, most));
        // The person sets the height from here on: the lanes stop claiming their room.
        delete panel.dataset.dockYields;
        panel.style.minHeight = "";
        panel.style.height = `${height}px`;
      },
      onEnd: commit,
      // The height on screen is what stays.
      onCancel: commit,
    });
  };

  return (
    <div
      ref={root}
      data-key-panel
      // Until dragged it gives way to the lanes (`TimelinePanel`), down to `firstMinHeight`.
      data-dock-yields={yields ? "" : undefined}
      className={cn(
        "relative flex min-h-0 flex-col border-t border-border-strong bg-surface-sunken",
        // Not `shrink-0`: in a short timeline the panel gives way instead of being cut. Yielding,
        // it shrinks long before the lanes' box does.
        "data-[dock-yields]:shrink-[1000]",
        maximized && "flex-1",
      )}
      style={style}
    >
      {!maximized && (
        <div
          role="separator"
          aria-orientation="horizontal"
          className="absolute inset-x-0 -top-1 z-20 h-2 cursor-row-resize"
          onPointerDown={drag}
        />
      )}
      <PanelToolbar rows={rows} actions={actions} />
      <div className="flex min-h-0 flex-1">
        <div
          className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden"
          style={curves ? { flex: `0 0 ${keyframeConfig.panel.headerWidth}px` } : undefined}
        >
          <div className="relative flex min-h-full flex-col">
            {rows.length === 0 ? (
              <p className="px-3 py-2 text-sm text-subtle-foreground">
                {scope === "all" ? "Nothing has keys yet." : "Select a clip that has keys."}
              </p>
            ) : (
              rows.map((entry) => (
                <OwnerGroup
                  key={entry.owner.id}
                  entry={entry}
                  scale={scale}
                  selectedIds={selectedIds}
                  headersOnly={curves}
                />
              ))
            )}
            <div className="flex flex-1">
              <div
                className="shrink-0 border-r-[1.5px] border-border-strong bg-muted"
                style={{ width: keyframeConfig.panel.headerWidth }}
              />
            </div>
            {!curves && (
              <div
                className="pointer-events-none absolute inset-y-0 right-0 overflow-hidden"
                style={{ left: keyframeConfig.panel.headerWidth }}
              >
                <PanelPlayhead />
                <StretchBracket pxPerSecond={scale.pxPerSecond} root={root} />
              </div>
            )}
          </div>
        </div>
        {curves && (
          <ContextMenu items={() => (selection.length > 0 ? menus.selection() : [])}>
            <CurveGraph rows={rows} />
          </ContextMenu>
        )}
      </div>
      <PresetStrip />
    </div>
  );
}
