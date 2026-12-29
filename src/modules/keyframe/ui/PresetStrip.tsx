import { useMemo, type CSSProperties } from "react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import type { KeyRef } from "@/modules/animation";
import { EASE_PRESETS, presetOf, type EasePresetId } from "@/modules/project";
import { cn } from "@/ui";
import { keyframeConfig } from "../keyframe.config";
import { keyframeRef } from "../keyframe.ref";
import type { OwnerOf } from "../keyframe.types";
import { findKeys } from "../logic/picking";
import { selectedSegments } from "../logic/segments";
import { EaseThumb } from "./EaseThumb";
import { useOwnerOf } from "./owner.hook";
import { useKeyActions } from "./panel.actions.hook";

/** The preset every one of these keys has, `"custom"` when they agree on none, null when they differ. */
function sharedPreset(ownerOf: OwnerOf, keys: readonly KeyRef[]): EasePresetId | "custom" | null {
  const found = findKeys(ownerOf, keys).map((hit) => presetOf(hit.key.ease));
  const first = found[0];
  return first !== undefined && found.every((p) => p === first) ? first : null;
}

/**
 * Under the panel in Keyframes and Curves: every preset as a thumbnail, applied with a click to the
 * segments the selection means, and Custom, which marks a curve that is none of them and can't be
 * clicked.
 */
export function PresetStrip() {
  const actions = useKeyActions();
  const { view } = useModule(keyframeRef);
  const ownerOf = useOwnerOf();
  const selection = useStore(view, (s) => s.selection);
  const segments = useMemo(() => selectedSegments(ownerOf, selection), [ownerOf, selection]);
  const current = useMemo(() => sharedPreset(ownerOf, segments), [ownerOf, segments]);
  const none = segments.length === 0;

  return (
    <div
      // Short and without names in a panel marked `data-compact`, gone in a `data-no-strip` one (`KeyPanel`).
      className="flex h-(--strip) shrink-0 items-center gap-1 overflow-x-auto border-t border-border-strong bg-muted px-2 [[data-compact]_&]:h-(--strip-compact) [[data-no-strip]_&]:hidden"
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
      {EASE_PRESETS.map((preset) => (
        <button
          key={preset.id}
          type="button"
          disabled={none}
          title={keyframeConfig.presetHints[preset.id] ?? preset.label}
          className={cn(
            "flex shrink-0 cursor-pointer flex-col items-center rounded-xs border px-1.5 pb-0.5 [[data-compact]_&]:pb-0 text-muted-foreground hover:bg-hover hover:text-foreground disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent",
            current === preset.id ? "border-mark text-foreground" : "border-transparent",
          )}
          onClick={() => actions.ease(preset.id)}
        >
          <EaseThumb ease={preset.ease} />
          <span className="text-2xs leading-3 [[data-compact]_&]:sr-only">{preset.label}</span>
        </button>
      ))}
      <div
        title="Custom: a curve you shaped with the handles"
        className={cn(
          "flex shrink-0 flex-col items-center rounded-xs border border-dashed px-1.5 pb-0.5 text-subtle-foreground [[data-compact]_&]:pb-0",
          current === "custom" ? "border-mark text-foreground" : "border-border-strong",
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
    </div>
  );
}
