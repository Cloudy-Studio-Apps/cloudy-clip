import { MoveVertical, Tangent } from "lucide-react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import { Popover, ToolbarButton, ToolbarSeparator } from "@/ui";
import { keyframeRef } from "../keyframe.ref";
import { FIT, isFit } from "../logic/scale";
import { SideTiles } from "./SideTiles";

/** Takes the focus into the popover, so the keyboard reaches its pictures. */
const focusFirst = (box: HTMLElement | null) =>
  box?.querySelector<HTMLElement>("button:enabled")?.focus();

/**
 * The buttons in the graph's top right corner: Handles opens the pictures of the selected keys' sides, and
 * Fit values shows every value again. It renders only when one of them turns on or off.
 */
export function GraphBar() {
  const { view } = useModule(keyframeRef);
  const hasKeys = useStore(view, (s) => s.selection.length > 0);
  const fits = useStore(view, (s) => isFit(s.valueZoom));
  return (
    // Between the buttons a press is the graph's.
    <div className="pointer-events-none absolute right-0 top-0 flex items-center rounded-bl-sm bg-surface-sunken [&_button]:pointer-events-auto [&_button]:!h-6">
      <Popover
        trigger={
          <ToolbarButton
            icon={<Tangent />}
            title="Turn the handles and the hold of the selected keys on or off"
            disabled={!hasKeys}
          >
            Handles
          </ToolbarButton>
        }
      >
        <div ref={focusFirst}>
          <SideTiles />
        </div>
      </Popover>
      <ToolbarSeparator className="mx-0.5" />
      <ToolbarButton
        icon={<MoveVertical />}
        title="Show every value again. Alt + wheel zooms the values, the middle button moves them"
        disabled={fits}
        onClick={() => view.setState({ valueZoom: FIT })}
      >
        Fit values
      </ToolbarButton>
    </div>
  );
}
