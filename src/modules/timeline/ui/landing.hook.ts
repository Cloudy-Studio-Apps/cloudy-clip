import { useCallback } from "react";
import type { Micros } from "@/core";
import { nearestFrame, useOpenComposition } from "@/modules/project";
import { useTimelineScope } from "./scope.hook";

/**
 * Where a press at a time that snapped to nothing puts the playhead: on the nearest whole frame, as
 * the arrow keys do, so what is keyed there sits on a frame. A sound-scope timeline is free, since
 * sound has no frames.
 */
export function useLandingTime(): (time: Micros) => Micros {
  const fps = useOpenComposition()?.format.fps;
  const free = useTimelineScope() === "sound";
  return useCallback(
    (time) => (free || fps === undefined ? time : nearestFrame(time, fps)),
    [free, fps],
  );
}
