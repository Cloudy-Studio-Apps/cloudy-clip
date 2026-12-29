import type { Micros } from "@/core";
import type { CueTimeField } from "../subtitle.types";

/** The shortest a cue's times can make it from the cue list or the timing keys: 0.2 s. */
export const MIN_CUE: Micros = 200_000;

/**
 * Where one time of a cue may go: between its neighbours (`prevEnd`, `nextStart`) and at least
 * `MIN_CUE` long (or as long as it already is, if shorter). `field` `"start"` and `"end"` are edge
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
  const min = Math.min(MIN_CUE, cue.duration);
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
