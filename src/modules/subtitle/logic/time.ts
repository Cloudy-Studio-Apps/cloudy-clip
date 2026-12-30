import type { Micros } from "@/core";
import { subtitleConfig } from "../subtitle.config";
import type { CueTimeField } from "../subtitle.types";

/**
 * Where one time of a cue may go: between its neighbours (`prevEnd`, `nextStart`) and at least
 * `subtitleConfig.cues.shortest` long (or as long as it already is, if shorter). `field` `"start"` and `"end"` are edge
 * times, `"length"` a length; `"move"` is a new start keeping the length. `clamped` says the value
 * had to change.
 */
export function clampCue(
  cue: { start: Micros; duration: Micros },
  bounds: { prevEnd: Micros; nextStart: Micros },
  field: CueTimeField | "move",
  value: Micros,
): { time: Micros; clamped: boolean } {
  const end = cue.start + cue.duration;
  const min = Math.min(subtitleConfig.cues.shortest, cue.duration);
  const clamp = (lo: number, hi: number) => Math.max(lo, Math.min(Math.max(lo, hi), value));
  const time =
    field === "start"
      ? clamp(bounds.prevEnd, end - min)
      : field === "end"
        ? clamp(cue.start + min, bounds.nextStart)
        : field === "length"
          ? clamp(min, bounds.nextStart - cue.start)
          : clamp(bounds.prevEnd, bounds.nextStart - cue.duration);
  return { time, clamped: time !== value };
}
