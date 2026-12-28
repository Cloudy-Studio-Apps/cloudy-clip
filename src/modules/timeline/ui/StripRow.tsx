import { memo } from "react";
import { useStore } from "zustand";
import { ErrorBoundary, useModule } from "@/core";
import type { Clip, TrackId } from "@/modules/project";
import { cn } from "@/ui";
import { timeToPx } from "../logic/geometry";
import { timelineRef } from "../timeline.ref";
import type { ClipStrip } from "../timeline.types";

interface StripBoxProps {
  strip: ClipStrip;
  clip: Clip;
  pxPerSecond: number;
}

const StripBox = memo(function StripBox({ strip, clip, pxPerSecond }: StripBoxProps) {
  const view = useModule(timelineRef).view;
  const selected = useStore(view, (s) => s.selection.includes(clip.id));
  // Moves with its clip while a cut preview shifts it, as `TimelineClip` does.
  const shift = useStore(view, (s) => s.cutPreview?.shifts[clip.id] ?? 0);
  const Strip = strip.component;
  return (
    <div
      data-strip-of={clip.id}
      className={cn("absolute inset-y-0", shift !== 0 && "transition-transform duration-100")}
      style={{
        left: timeToPx(clip.start, pxPerSecond),
        width: timeToPx(clip.duration, pxPerSecond),
        transform: shift !== 0 ? `translateX(${timeToPx(shift, pxPerSecond)}px)` : undefined,
      }}
    >
      <ErrorBoundary name={strip.id}>
        <Strip clip={clip} selected={selected} pxPerSecond={pxPerSecond} />
      </ErrorBoundary>
    </div>
  );
});

/** One clip strip's row under a lane: a box under each of the given clips it applies to. */
export function StripRow({
  trackId,
  strip,
  clips,
  pxPerSecond,
}: {
  /** The track the row is under; a point over the row counts as over it. */
  trackId: TrackId;
  strip: ClipStrip;
  /** The lane's clips in the rendered pages. */
  clips: readonly Clip[];
  pxPerSecond: number;
}) {
  return (
    <div
      data-strip-track={trackId}
      className="relative border-b border-border"
      style={{ height: strip.height }}
    >
      {clips
        .filter((clip) => strip.appliesTo(clip))
        .map((clip) => (
          <StripBox key={clip.id} strip={strip} clip={clip} pxPerSecond={pxPerSecond} />
        ))}
    </div>
  );
}
