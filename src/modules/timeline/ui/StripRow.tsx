import { memo } from "react";
import { useStore } from "zustand";
import { ErrorBoundary, useModule } from "@/core";
import type { Clip } from "@/modules/project";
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
  const Strip = strip.component;
  return (
    <div
      data-strip-of={clip.id}
      className="absolute inset-y-0"
      style={{
        left: timeToPx(clip.start, pxPerSecond),
        width: timeToPx(clip.duration, pxPerSecond),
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
  strip,
  clips,
  pxPerSecond,
}: {
  strip: ClipStrip;
  /** The lane's clips in the rendered pages. */
  clips: readonly Clip[];
  pxPerSecond: number;
}) {
  return (
    <div className="relative border-b border-border" style={{ height: strip.height }}>
      {clips
        .filter((clip) => strip.appliesTo(clip))
        .map((clip) => (
          <StripBox key={clip.id} strip={strip} clip={clip} pxPerSecond={pxPerSecond} />
        ))}
    </div>
  );
}
