import { useRef, type CSSProperties } from "react";
import { cn } from "@/ui";
import { keyframeConfig } from "../keyframe.config";
import { PickedCurveButtons } from "./CurveTiles";
import { usePickedCurve } from "./picked.curve.hook";
import { SaveCurve } from "./SaveCurve";

/**
 * Under the panel in Keyframes and Curves: every preset as a thumbnail, applied with a click to the
 * segments the selection means, Custom, which marks a curve that is none of them and can't be clicked,
 * the user's saved ones, and Save curve, which stays in view while the row scrolls.
 */
export function PresetStrip() {
  const { preset } = usePickedCurve();
  const row = useRef<HTMLDivElement>(null);
  // A curve just saved is the last of the row; a frame later it is there.
  const showLast = () =>
    requestAnimationFrame(() => row.current?.scrollTo({ left: row.current.scrollWidth }));

  return (
    <div
      // Short and without names in a panel marked `data-compact`, gone in a `data-no-strip` one (`KeyPanel`).
      className="flex h-(--strip) shrink-0 items-center gap-1 border-t border-border-strong bg-muted px-2 [[data-compact]_&]:h-(--strip-compact) [[data-no-strip]_&]:hidden"
      style={
        {
          "--strip": `${keyframeConfig.panel.stripHeight}px`,
          "--strip-compact": `${keyframeConfig.panel.compactStripHeight}px`,
        } as CSSProperties
      }
    >
      <span className="mr-1 shrink-0 font-hand text-sm font-bold text-muted-foreground">
        Between keys:
      </span>
      <div ref={row} className="flex h-full min-w-0 flex-1 items-center gap-1 overflow-x-auto">
        <PickedCurveButtons look="strip">
          <div
            title="Custom: a curve you shaped with the handles"
            className={cn(
              "flex shrink-0 flex-col items-center rounded-xs border border-dashed px-1.5 pb-0.5 text-subtle-foreground [[data-compact]_&]:pb-0",
              preset === "custom" ? "border-mark text-foreground" : "border-border-strong",
            )}
          >
            <svg
              width={keyframeConfig.thumb.width}
              height={keyframeConfig.thumb.height}
              viewBox={`0 0 ${keyframeConfig.thumb.width} ${keyframeConfig.thumb.height}`}
              aria-hidden
            >
              <path
                d={`M0 ${keyframeConfig.thumb.baseline}C${keyframeConfig.thumb.customControls} ${keyframeConfig.thumb.width} ${keyframeConfig.thumb.baseline - keyframeConfig.thumb.rise}`}
                fill="none"
                stroke="currentColor"
                strokeWidth={keyframeConfig.thumb.lineWidth}
                strokeDasharray={keyframeConfig.thumb.customDash}
              />
            </svg>
            <span className="text-2xs leading-3 [[data-compact]_&]:sr-only">Custom</span>
          </div>
        </PickedCurveButtons>
      </div>
      <SaveCurve onSaved={showLast} />
    </div>
  );
}
