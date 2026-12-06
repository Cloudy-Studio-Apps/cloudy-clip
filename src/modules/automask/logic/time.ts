import type { Micros } from "@/core";
import { sourceSpan, speedOf, timeOfContent, type Clip } from "@/modules/project";

/** The timeline time the clip plays file time `source` at (not clamped to the clip). */
export function timelineTime(clip: Clip, source: Micros): Micros {
  const played = speedOf(clip).reversed
    ? clip.sourceIn + sourceSpan(clip) - source
    : source - clip.sourceIn;
  return timeOfContent(clip, (clip.animationOrigin ?? 0) + played);
}

/** The clip's own (content) time at which it plays file time `source`: where its keys sit. */
export function contentOfSource(clip: Clip, source: Micros): Micros {
  const played = speedOf(clip).reversed
    ? clip.sourceIn + sourceSpan(clip) - source
    : source - clip.sourceIn;
  return (clip.animationOrigin ?? 0) + played;
}
