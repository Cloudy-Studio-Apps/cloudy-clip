import { useEffect } from "react";
import { useModule } from "@/core";
import { previewRef } from "@/modules/preview";
import type { Clip } from "@/modules/project";
import { automaskRef } from "../automask.ref";
import { timelineTime } from "../logic/time";

/**
 * While a mask tracks and Follow is on, the playhead goes where the tracking front is (the latest
 * live frame); a move of the playhead by anything else turns Follow off.
 */
export function usePickingFollow(clip: Clip | undefined, key: string | null) {
  const { ui, status } = useModule(automaskRef);
  const { playback } = useModule(previewRef);
  useEffect(() => {
    if (!clip || !key) return;
    let seeking = false;
    let first = true;
    const tracking = () => status.getState().masks[key]?.state === "tracking";
    const stops = [
      playback.onTime(() => {
        // The first call is the current time, not a move.
        if (first || seeking || !tracking()) return void (first = false);
        if (ui.getState().follow) ui.setState({ follow: false });
      }),
      ui.subscribe((next, before) => {
        const frame = next.live[key];
        if (!next.follow || !tracking() || !frame || frame === before.live[key]) return;
        seeking = true;
        playback.seek(timelineTime(clip, frame.at));
        seeking = false;
      }),
    ];
    return () => {
      for (const stop of stops) stop();
    };
  }, [clip, key, playback, status, ui]);
}
