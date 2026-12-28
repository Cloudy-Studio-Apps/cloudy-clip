import { KEY_PATHS, type KeyTrack } from "@/modules/project";
import { pxToTime } from "@/modules/timeline";
import { startDrag } from "@/ui";
import { barOf } from "../logic/bar";
import type { BarDragOptions, BarStep } from "../path.bar.types";
import { paintBar } from "./bar.paint";

/**
 * Drags a clip's trip, one end of it or a mark: the bars of every part of the follower move in the
 * DOM, the picture shows where it would be at the playhead and the line where it snaps. Release sends
 * one command; Escape puts everything back.
 */
export function startBarDrag({
  event,
  root,
  parts,
  pxPerSecond,
  candidates,
  snapLine,
  step,
  preview,
}: BarDragOptions): void {
  // Only those near the viewport are drawn.
  const bars = parts.map(({ clip }) =>
    root.querySelector<HTMLElement>(`[data-path-bar="${clip.id}"]`),
  );
  let last: BarStep | null = null;

  const draw = (tracks: readonly KeyTrack[]) =>
    parts.forEach(({ clip }, i) => {
      const animation = { ...clip.animation, [KEY_PATHS.progress]: tracks[i]! };
      const bar = barOf({ ...clip, animation });
      if (bars[i] && bar) paintBar(bars[i], clip, bar);
    });
  const putBack = () => {
    draw(parts.map(({ track }) => track));
    snapLine.setState({ at: null });
  };
  const clear = () => parts.forEach((part) => preview(part, null));

  startDrag({
    event,
    perFrame: true,
    onMove(dx, _dy, e) {
      const targets = e.ctrlKey || e.metaKey ? [] : candidates;
      last = step(pxToTime(dx, pxPerSecond), targets);
      const { tracks, edges } = last;
      draw(tracks);
      parts.forEach((part, i) => preview(part, tracks[i]!));
      snapLine.setState({ at: edges.find((edge) => targets.includes(edge)) ?? null });
    },
    onEnd() {
      if (!last) return;
      putBack();
      // The picture stays where it was dropped until the command has written it.
      if (last.send) void last.send().finally(clear);
      else clear();
    },
    onCancel() {
      if (!last) return;
      putBack();
      clear();
    },
  });
}
