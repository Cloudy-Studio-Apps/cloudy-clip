import { pxToTime } from "@/modules/timeline";
import { startDrag } from "@/ui";
import type { BarDragOptions, BarStep } from "../path.bar.types";
import { barsPreview } from "./bars.preview";

/**
 * Drags a clip's trip, one end of it or a mark: the bars of every part of the follower move in the
 * DOM, the picture shows where it would be at the playhead and the line where it snaps. Release sends
 * one command; Escape puts everything back as it is saved now.
 */
export function startBarDrag({
  event,
  root,
  parts,
  clips,
  pxPerSecond,
  candidates,
  snapLine,
  step,
  preview,
}: BarDragOptions): void {
  const bars = barsPreview(root, parts, preview);
  let last: BarStep | null = null;
  const putBack = () => {
    bars.putBack(clips());
    snapLine.setState({ at: null });
  };

  startDrag({
    event,
    perFrame: true,
    onMove(dx, _dy, e) {
      const targets = e.ctrlKey || e.metaKey ? [] : candidates;
      last = step(pxToTime(dx, pxPerSecond), targets);
      const { tracks, edges } = last;
      bars.show(tracks);
      snapLine.setState({ at: edges.find((edge) => targets.includes(edge)) ?? null });
    },
    onEnd() {
      if (!last) return;
      putBack();
      // The picture stays where it was dropped until the command has written it.
      if (last.send) void last.send().finally(bars.clear);
      else bars.clear();
    },
    onCancel() {
      if (!last) return;
      putBack();
      bars.clear();
    },
  });
}
