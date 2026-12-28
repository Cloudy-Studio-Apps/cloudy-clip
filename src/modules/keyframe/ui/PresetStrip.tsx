import { useMemo } from "react";
import { useStore } from "zustand";
import { useKernel, useModule, report } from "@/core";
import type { KeyRef } from "@/modules/animation";
import { EASE_PRESETS, presetOf, type EasePresetId } from "@/modules/project";
import { cn } from "@/ui";
import { keyframeConfig } from "../keyframe.config";
import { setEase } from "../keyframe.ease.commands";
import { keyframeRef } from "../keyframe.ref";
import type { OwnerOf } from "../keyframe.types";
import { findKey } from "../logic/picking";
import { EaseThumb } from "./EaseThumb";
import { useOwnerOf } from "./owner.hook";

/** The preset every selected key has, `"custom"` when they agree on none, null when they differ. */
function sharedPreset(
  ownerOf: OwnerOf,
  selection: readonly KeyRef[],
): EasePresetId | "custom" | null {
  const found = selection.flatMap((ref) => {
    const hit = findKey(ownerOf, ref);
    return hit ? [presetOf(hit.key.ease)] : [];
  });
  const first = found[0];
  return first !== undefined && found.every((p) => p === first) ? first : null;
}

/**
 * Under the panel in Keyframes and Curves: every preset as a thumbnail, applied to the selected
 * keys with a click, and Custom, which marks a curve that is none of them and can't be clicked.
 */
export function PresetStrip() {
  const { bus } = useKernel();
  const { view } = useModule(keyframeRef);
  const ownerOf = useOwnerOf();
  const selection = useStore(view, (s) => s.selection);
  const current = useMemo(() => sharedPreset(ownerOf, selection), [ownerOf, selection]);
  const none = selection.length === 0;

  return (
    <div
      className="flex shrink-0 items-center gap-1 overflow-x-auto border-t border-border-strong bg-muted px-2"
      style={{ height: keyframeConfig.panel.stripHeight }}
    >
      <span className="mr-1 shrink-0 font-hand text-sm font-bold text-muted-foreground">
        Curve after this key
      </span>
      {EASE_PRESETS.map((preset) => (
        <button
          key={preset.id}
          type="button"
          disabled={none}
          title={preset.label}
          className={cn(
            "flex shrink-0 cursor-pointer flex-col items-center rounded-xs border px-1.5 pb-0.5 text-muted-foreground hover:bg-hover hover:text-foreground disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent",
            current === preset.id ? "border-mark text-foreground" : "border-transparent",
          )}
          onClick={() =>
            void bus
              .run(setEase, {
                changes: selection.map((key) => ({ key, ease: preset.id })),
              })
              .then(report)
          }
        >
          <EaseThumb ease={preset.ease} />
          <span className="text-2xs leading-3">{preset.label}</span>
        </button>
      ))}
      <div
        title="A curve you shaped with the handles"
        className={cn(
          "flex shrink-0 flex-col items-center rounded-xs border border-dashed px-1.5 pb-0.5 text-subtle-foreground",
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
            strokeWidth={1.5}
            strokeDasharray="3 2"
          />
        </svg>
        <span className="text-2xs leading-3">Custom</span>
      </div>
    </div>
  );
}
