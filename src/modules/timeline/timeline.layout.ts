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
