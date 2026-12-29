import type { Micros, TimelineScopeName } from "@/core";
import { withPartners, type Clip, type ClipId, type ProjectState } from "@/modules/project";
import type { JunctionKindOf } from "../timeline.types";
import { findOverlap } from "./placement";
import { clipsInScope } from "./scope";

/**
 * What a drag on `clipId` moves: the clip first, then the rest of the selection when the clip is
 * in it, then their linked partners. The selection is shared between pages, so only what the scope
 * lists is taken from it; on `"sound"` partners stay behind too, so no picture moves.
 */
export function clipsToMove(
  state: ProjectState,
  clipId: ClipId,
  selection: readonly ClipId[],
  scope: TimelineScopeName,
): Clip[] {
  const ids = new Set([clipId, ...(selection.includes(clipId) ? selection : [])]);
  const named = clipsInScope(
    state,
    [...ids].flatMap((id) => state.clips[id] ?? []),
    scope,
  );
  if (scope === "sound") return named;
  return withPartners(
    state,
    named.map((clip) => clip.id),
  ).flatMap((id) => state.clips[id] ?? []);
}

/**
 * Whether the clips can move together by `delta`: none before 0, none over a clip that isn't one
 * of them. A clip dragged over another track is given with that `trackId`.
 */
export function fits(
  state: ProjectState,
  clips: readonly Clip[],
  delta: Micros,
  kindOf: JunctionKindOf,
): boolean {
  const ids = new Set(clips.map((clip) => clip.id));
  return clips.every((clip) => {
    const start = clip.start + delta;
    return start >= 0 && !findOverlap(state, clip.trackId, start, clip.duration, ids, clip, kindOf);
  });
}
