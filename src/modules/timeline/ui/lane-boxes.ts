import type { LaneBox } from "../timeline.types";

/**
 * Screen boxes of the timeline lanes rendered under `root`, and of the clip strip rows under them,
 * which count as their track. Each box's left edge is time 0; a track's lane comes before its rows.
 */
export function laneBoxes(root: ParentNode = document): LaneBox[] {
  const rows = root.querySelectorAll<HTMLElement>("[data-track-id], [data-strip-track]");
  return [...rows].flatMap((row) => {
    const trackId = row.dataset.trackId ?? row.dataset.stripTrack;
    if (!trackId) return [];
    const rect = row.getBoundingClientRect();
    return [{ trackId, left: rect.left, top: rect.top, bottom: rect.bottom }];
  });
}
