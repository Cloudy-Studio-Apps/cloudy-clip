import type { CSSProperties } from "react";
import { ZoomIn, ZoomOut } from "lucide-react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import { previewRef } from "@/modules/preview";
import { IconButton } from "@/ui";
import { timelineRef } from "../timeline.ref";
import { timelineConfig } from "../timeline.config";

// Log scale so the slider feels even from "whole hour" to "single frames".
const RANGE = Math.log(timelineConfig.zoom.max / timelineConfig.zoom.min);
const toSlider = (pps: number) => Math.log(pps / timelineConfig.zoom.min) / RANGE;
const fromSlider = (v: number) => timelineConfig.zoom.min * Math.exp(v * RANGE);

/**
 * Timeline zoom, around the playhead (Ctrl + wheel zooms too, around the pointer): a slider between
 * two buttons that zoom by a step. After a press the slider gives the keyboard back, so the arrows
 * and Home move the playhead.
 */
export function ZoomSlider() {
  const timeline = useModule(timelineRef);
  const { playback } = useModule(previewRef);
  const pxPerSecond = useStore(timeline.view, (s) => s.pxPerSecond);

  const zoomTo = (next: number) => timeline.zoomOn(playback.getTime(), next);

  return (
    <div className="flex shrink-0 items-center gap-0.5">
      <IconButton
        label="Zoom out"
        className="!size-6"
        onClick={() => zoomTo(pxPerSecond / timelineConfig.zoom.buttonFactor)}
      >
        <ZoomOut />
      </IconButton>
      <input
        type="range"
        min={0}
        max={1}
        step={timelineConfig.zoom.sliderStep}
        aria-label="Zoom"
        title="Zoom (Ctrl + wheel)"
        value={toSlider(pxPerSecond)}
        onChange={(e) => zoomTo(fromSlider(Number(e.currentTarget.value)))}
        onPointerDown={(e) => {
          const slider = e.currentTarget;
          // On the window: the release may be anywhere.
          window.addEventListener("pointerup", () => slider.blur(), { once: true });
        }}
        className="w-[90px]"
        style={{ "--v": `${toSlider(pxPerSecond) * 100}%` } as CSSProperties}
      />
      <IconButton
        label="Zoom in"
        className="!size-6"
        onClick={() => zoomTo(pxPerSecond * timelineConfig.zoom.buttonFactor)}
      >
        <ZoomIn />
      </IconButton>
    </div>
  );
}
