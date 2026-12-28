import { Fragment, useMemo, type RefObject } from "react";
import { useStore } from "zustand";
import { useModule, usePoint, type Micros, type TimelineScopeName } from "@/core";
import { projectRef } from "@/modules/project";
import { inScope } from "../logic/scope";
import { stripsOf } from "../logic/strips";
import { clipStrips } from "../timeline.points";
import type { TimelineLane } from "../timeline.types";
import { StripRow } from "./StripRow";
import { TrackHeader } from "./TrackHeader";
import { TrackInsert } from "./TrackInsert";
import { TrackLane } from "./TrackLane";

interface TimelineLanesProps {
  /** The listed tracks, each with only the clips of the rendered pages. */
  lanes: readonly TimelineLane[];
  scope: TimelineScopeName;
  contentWidth: number;
  pxPerSecond: number;
  from: Micros;
  to: Micros;
  rootRef: RefObject<HTMLDivElement | null>;
}

/** The rows of the timeline panel: an insert point, then a header and a lane for each track. */
export function TimelineLanes({
  lanes,
  scope,
  contentWidth,
  pxPerSecond,
  from,
  to,
  rootRef,
}: TimelineLanesProps) {
  const projectClips = useStore(useModule(projectRef).store.api, (s) => s.clips);
  const allStrips = usePoint(clipStrips);
  const strips = useMemo(
    () => allStrips.filter((s) => inScope(s, scope)).sort((a, b) => a.order - b.order),
    [allStrips, scope],
  );
  // From all of a track's clips, not only the rendered ones, so scrolling keeps lane heights.
  const rows = useMemo(
    () => lanes.map(({ track }) => stripsOf({ clips: projectClips }, track, strips)),
    [lanes, projectClips, strips],
  );
  return lanes.map(({ track, index, clips }, position) => (
    <Fragment key={track.id}>
      <TrackInsert index={index} above={lanes[position - 1]?.track.kind} below={track.kind} />
      <div className="flex">
        <TrackHeader
          track={track}
          code={scope === "sound" ? `A${position + 1}` : undefined}
          extraHeight={rows[position]!.reduce((sum, strip) => sum + strip.height, 0)}
        />
        <div style={{ width: contentWidth }}>
          <TrackLane
            track={track}
            clips={clips}
            pxPerSecond={pxPerSecond}
            from={from}
            to={to}
            rootRef={rootRef}
          />
          {rows[position]!.map((strip) => (
            <StripRow key={strip.id} strip={strip} clips={clips} pxPerSecond={pxPerSecond} />
          ))}
        </div>
      </div>
    </Fragment>
  ));
}
