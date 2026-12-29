import { useCallback } from "react";
import { useModule } from "@/core";
import { projectRef, useOpenComposition } from "@/modules/project";
import { previewRef } from "@/modules/preview";
import { startDrag } from "@/ui";
import { pxToTime } from "../logic/geometry";
import { snapTime } from "../logic/placement";
import { timelineConfig } from "../timeline.config";
import { timelineRef } from "../timeline.ref";
import { useLandingTime } from "./landing.hook";
import { useSnapCandidates } from "./snap.hook";

/**
 * Starts a scrub drag: the playhead follows the pointer, snapping to clip edges, cuts and markers
 * unless Ctrl (Cmd) is held. Where it doesn't snap it lands on whole frames, but for sound
 * (`useLandingTime`). Each move plays a slice of sound (`PreviewApi.scrub`, silent while a recording
 * runs). `target`'s left edge is time 0; the pointer is captured on it until the release. Escape
 * puts the playhead back where it was. Nothing is written to the project.
 */
export function useScrubDrag(): (down: PointerEvent, target: HTMLElement) => void {
  const preview = useModule(previewRef);
  const project = useModule(projectRef).store;
  const timeline = useModule(timelineRef);
  const compositionId = useOpenComposition()?.id;
  const snapCandidates = useSnapCandidates();
  const landing = useLandingTime();

  return useCallback(
    (down, target) => {
      const { playback } = preview;
      const px = timeline.view.getState().pxPerSecond;
      const from = playback.getTime();
      target.setPointerCapture(down.pointerId);
      // The playhead is what moves, so it is no target: 0 stands in for it (already one).
      const candidates = compositionId ? snapCandidates(project.getState(), compositionId, 0) : [];
      const scrubTo = (event: PointerEvent) => {
        const time = Math.max(0, pxToTime(event.clientX - target.getBoundingClientRect().left, px));
        const free = event.ctrlKey || event.metaKey;
        const to = free ? time : snapTime(time, candidates, pxToTime(timelineConfig.snap.px, px));
        // A cut or a marker may sit between two frames: on one, snapped or pressed right on it, the
        // playhead stays exactly there.
        const snapped = !free && candidates.includes(to);
        playback.seek(snapped ? to : landing(to));
        preview.scrub(playback.getTime());
      };
      scrubTo(down);
      startDrag({
        event: down,
        threshold: 0,
        onMove: (_dx, _dy, event) => scrubTo(event),
        onEnd() {},
        onCancel: () => playback.seek(from),
      });
    },
    [preview, project, timeline, compositionId, snapCandidates, landing],
  );
}
