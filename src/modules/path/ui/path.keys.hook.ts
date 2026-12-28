import { useEffect } from "react";
import { isShortcut, notify, useKernel, useModule } from "@/core";
import { previewRef } from "@/modules/preview";
import { removePoint, type MotionPath } from "@/modules/project";
import { timelineRef, useOwnShortcut } from "@/modules/timeline";
import { updatePath } from "../path.commands";
import { detachPath } from "../path.follow.commands";
import { unmarkPath } from "../path.mark.commands";
import { pathRef } from "../path.ref";

const isDelete = (e: KeyboardEvent) => e.key === "Delete" || e.key === "Backspace";

/** Keeps a key press from going any further, so the timeline never deletes the clip. */
const keep = (e: KeyboardEvent) => {
  e.preventDefault();
  e.stopPropagation();
};

/**
 * Delete or Backspace for what is selected of a path: the point of the shown path, else the mark,
 * else, with a bar selected, its clip stops following. Whatever comes of it, the key goes no further.
 * With a bar selected that also holds on the pages that don't show it (their timeline shares the
 * selection), where it changes nothing.
 */
export function usePathKeys(shown: MotionPath | null, point: number | null): void {
  const { bus } = useKernel();
  const { ui } = useModule(pathRef);
  const { playback } = useModule(previewRef);
  const timeline = useModule(timelineRef);
  const isOwn = useOwnShortcut();

  useEffect(() => {
    if (!shown || point === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (!isDelete(e) || !isOwn(e)) return;
      keep(e);
      const points = removePoint(shown.points, point);
      if (points.length === shown.points.length) {
        return notify("info", "A path keeps at least two points.");
      }
      ui.setState({ selectedPoint: null });
      void bus.run(updatePath, { pathId: shown.id, points });
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [bus, ui, isOwn, shown, point]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const { selected, selectedMark } = ui.getState();
      if (!selected || !isDelete(e) || !isShortcut(e) || timeline.activeScope() === null) return;
      keep(e);
      if (!isOwn(e)) return;
      const { clipId } = selected;
      if (selectedMark) void bus.run(unmarkPath, { clipId, keyIds: [selectedMark] });
      else void bus.run(detachPath, { clipIds: [clipId], at: playback.getTime() });
    };
    // On its way back up, after what takes the key going down. A key of the Keyframes panel or a point
    // of a volume line takes it only when pressed after the bar, and a mask steps back while a bar is
    // selected (pressing it lets go of the bar). The app's shortcuts come last, on `window`.
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [bus, ui, playback, timeline, isOwn]);
}
