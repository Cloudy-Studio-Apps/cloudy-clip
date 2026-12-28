import type { CSSProperties } from "react";
import { ZoomIn, ZoomOut } from "lucide-react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import { previewRef } from "@/modules/preview";
import { timelineRef } from "../timeline.ref";
import { timelineConfig } from "../timeline.config";

// Log scale so the slider feels even from "whole hour" to "single frames".
const RANGE = Math.log(timelineConfig.zoom.max / timelineConfig.zoom.min);
const toSlider = (pps: number) => Math.log(pps / timelineConfig.zoom.min) / RANGE;
const fromSlider = (v: number) => timelineConfig.zoom.min * Math.exp(v * RANGE);

/** Timeline zoom, around the playhead (Ctrl + wheel zooms too, around the pointer). */
export function ZoomSlider() {
  const timeline = useModule(timelineRef);
  const { playback } = useModule(previewRef);
  const pxPerSecond = useStore(timeline.view, (s) => s.pxPerSecond);

  return (
    <label
      className="flex shrink-0 items-center gap-1.5 text-muted-foreground"
      title="Zoom (Ctrl + wheel)"
    >
      <ZoomOut aria-hidden className="size-4" />
      <input
        type="range"
        min={0}
        max={1}
        step={timelineConfig.zoom.sliderStep}
        aria-label="Zoom"
        value={toSlider(pxPerSecond)}
        onChange={(e) =>
          timeline.zoomOn(playback.getTime(), fromSlider(Number(e.currentTarget.value)))
        }
        className="w-[90px]"
        style={{ "--v": `${toSlider(pxPerSecond) * 100}%` } as CSSProperties}
      />
      <ZoomIn aria-hidden className="size-4" />
    </label>
  );
}
