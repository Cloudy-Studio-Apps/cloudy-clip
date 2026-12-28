import type { Micros } from "@/core";
import { snapTime } from "@/modules/timeline";
import { startDrag } from "@/ui";
import { floorToFrame } from "../logic/markers";

/**
 * Dragging a marker's flag: `place` moves it through the DOM on every move (snapped to `candidates`
 * within `threshold`, else to the frame), and `commit` gets the one new time on release, so it is
 * one undo step. A press that never moves is a `click`. Escape puts it back.
 */
export function startFlagDrag(options: {
  down: PointerEvent;
  start: Micros;
  frame: Micros;
  candidates: readonly Micros[];
  threshold: Micros;
  timeAtDelta: (px: number) => Micros;
  place: (time: Micros) => void;
  commit: (time: Micros) => void;
  click: () => void;
}): void {
  const { down, start, frame, candidates, threshold, timeAtDelta, place, commit, click } = options;
  let time = start;
  startDrag({
    event: down,
    onMove(dx) {
      const raw = Math.max(0, start + timeAtDelta(dx));
      const snapped = snapTime(raw, candidates, threshold);
      time = snapped === raw ? floorToFrame(raw, frame) : snapped;
      place(time);
    },
    onEnd(dragged) {
      if (!dragged) click();
      else if (time !== start) commit(time);
    },
    onCancel: () => place(start),
  });
}
