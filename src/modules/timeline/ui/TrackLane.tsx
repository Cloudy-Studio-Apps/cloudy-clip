import { memo, useEffect, useMemo, useRef } from "react";
import { useStore } from "zustand";
import { useModule, type Micros } from "@/core";
import { MEDIA_DROP, type MediaDragDetail } from "@/modules/media";
import { type Clip, type Track, projectRef } from "@/modules/project";
import { previewRef } from "@/modules/preview";
import { cn } from "@/ui";
import { timelineRef } from "../timeline.ref";
import { pxToTime } from "../logic/geometry";
import { snapTime } from "../logic/placement";
import { inScope } from "../logic/scope";
import type { ClipStrip, Scoped } from "../timeline.types";
import { trackHeight } from "../timeline.layout";
import { timelineConfig } from "../timeline.config";
import { useTrackChips } from "../junction.display";
import { CutPreviewMark } from "./CutPreviewMark";
import { JunctionChip } from "./JunctionChip";
import { StripRow } from "./StripRow";
import { TimelineClip } from "./TimelineClip";
import { useLandingTime } from "./landing.hook";
import { useTimelineScope } from "./scope.hook";
import { useSnapCandidates } from "./snap.hook";

/**
 * Junction chips are Edit only, as any entry without `scopes`: a chip removes or resizes a junction,
 * which moves the clips after it and their pictures.
 */
const JUNCTION_CHIPS: Scoped = {};

interface TrackLaneProps {
  track: Track;
  /** Clips of this track inside the rendered window. */
  clips: Clip[];
  /** The clip strips this track has, drawn as rows under the lane. */
  strips: readonly ClipStrip[];
  pxPerSecond: number;
  /** The rendered window, in microseconds; chips outside it are not drawn. */
  from: Micros;
  to: Micros;
  rootRef: React.RefObject<HTMLDivElement | null>;
}

/** Time under a screen x coordinate, relative to a lane element. */
function timeAt(lane: HTMLElement, clientX: number, pxPerSecond: number): Micros {
  return Math.max(0, pxToTime(clientX - lane.getBoundingClientRect().left, pxPerSecond));
}

/**
 * A track's lane and the strip rows under it: holds its clips, accepts media drops, and seeks on
 * empty clicks, on the lane or a row.
 */
export const TrackLane = memo(function TrackLane({
  track,
  clips,
  strips,
  pxPerSecond,
  from,
  to,
  rootRef,
}: TrackLaneProps) {
  const project = useModule(projectRef).store;
  const { playback } = useModule(previewRef);
  const timeline = useModule(timelineRef);
  const ref = useRef<HTMLDivElement>(null);
  const snapCandidates = useSnapCandidates();
  const landing = useLandingTime();
  const allChips = useTrackChips(track.id);
  const cutPreview = useStore(timeline.view, (s) =>
    s.cutPreview?.cut.trackId === track.id ? s.cutPreview : null,
  );
  const chipsShown = inScope(JUNCTION_CHIPS, useTimelineScope());
  const chips = useMemo(
    () => (chipsShown ? allChips.filter((c) => c.center >= from && c.center <= to) : []),
    [allChips, chipsShown, from, to],
  );

  useEffect(() => {
    const lane = ref.current;
    if (!lane) return;
    const onDrop = (event: Event) => {
      event.stopPropagation();
      const { item, clientX } = (event as CustomEvent<MediaDragDetail>).detail;
      const state = project.getState();
      const media = item.type === "media" ? state.media[item.id] : undefined;
      const threshold = pxToTime(timelineConfig.snap.px, pxPerSecond);
      const start = snapTime(
        timeAt(lane, clientX, pxPerSecond),
        snapCandidates(state, track.compositionId, playback.getTime()),
        threshold,
      );
      // An audio file needs an audio lane and an image a video lane; a video takes any lane (on an
      // audio lane, its sound lands there and its picture on a video track).
      const fits =
        !media || media.kind === "video" || (media.kind === "audio") === (track.kind === "audio");
      timeline.drop({ item, start, ...(fits && { trackId: track.id }) });
    };
    lane.addEventListener(MEDIA_DROP, onDrop);
    return () => lane.removeEventListener(MEDIA_DROP, onDrop);
  }, [
    playback,
    project,
    pxPerSecond,
    snapCandidates,
    timeline,
    track.compositionId,
    track.id,
    track.kind,
  ]);

  return (
    <div
      ref={ref}
      onPointerDown={(e) => {
        const empty =
          e.target instanceof Element && e.target.matches("[data-track-id], [data-strip-track]");
        if (e.button !== 0 || !empty) return;
        timeline.selectClip(null);
        playback.seek(landing(timeAt(e.currentTarget, e.clientX, pxPerSecond)));
      }}
    >
      <div
        data-track-id={track.id}
        className={cn(
          "relative border-b border-border bg-[repeating-linear-gradient(90deg,var(--border)_0_1px,transparent_1px_64px)]",
          cutPreview && "bg-primary-soft",
        )}
        style={{ height: trackHeight(track.kind) }}
      >
        {clips.map((clip) => (
          <TimelineClip key={clip.id} clip={clip} pxPerSecond={pxPerSecond} rootRef={rootRef} />
        ))}
        {chips.map((chip) => (
          <JunctionChip key={chip.junction.id} chip={chip} pxPerSecond={pxPerSecond} />
        ))}
        {cutPreview && <CutPreviewMark preview={cutPreview} pxPerSecond={pxPerSecond} />}
      </div>
      {strips.map((strip) => (
        <StripRow
          key={strip.id}
          trackId={track.id}
          strip={strip}
          clips={clips}
          pxPerSecond={pxPerSecond}
        />
      ))}
    </div>
  );
});
