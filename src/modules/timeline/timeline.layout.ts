import type { TimelineScopeName } from "@/core";
import type { TrackKind } from "@/modules/project";
import { timelineConfig } from "./timeline.config";

/**
 * Height of the rows above the first lane, in px: the ruler, plus the marks row on a sound-scope
 * timeline. The one answer to where the lanes start.
 */
export function rowsAbove(scope: TimelineScopeName): number {
  const { ruler, marks, context } = timelineConfig.rows;
  if (scope === "subtitle") return ruler + context;
  return scope === "sound" ? ruler + marks : ruler;
}

/** Height of a track lane, in px. */
export function trackHeight(kind: TrackKind): number {
  return timelineConfig.lane[kind];
}

/** What the rows above the lanes take with the scrollbar under them, in px: the least of the lanes' box. */
export const leastLanes = (scope: TimelineScopeName): number =>
  rowsAbove(scope) + timelineConfig.scroll.scrollbar;

/** The lanes' box with its first lane whole, in px. */
export const oneLane = (scope: TimelineScopeName): number =>
  leastLanes(scope) + trackHeight(scope === "sound" ? "audio" : "video");

/** What the panel takes over a dock while one whole lane is in view, in px: toolbar, tabs, ruler, lane. */
export const heightAboveDock = (scope: TimelineScopeName): number =>
  timelineConfig.rows.toolbar + timelineConfig.rows.tabs + oneLane(scope);
