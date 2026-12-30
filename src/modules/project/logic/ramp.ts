import type { Micros } from "@/core";
import type { Clip, KeyTrack, RampTable } from "../project.types";
import { isStill, trackValue } from "./animate";
import { cornerOf, jumpTimes } from "./ease";
import { KEY_PATHS } from "./key.paths";
import { projectConfig } from "../project.config";

/** One table per track, which is never changed in place. */
const tables = new WeakMap<KeyTrack, RampTable>();

/** A clip's ramp, or undefined when one speed plays it. */
export function rampOf(clip: Pick<Clip, "animation">): KeyTrack | undefined {
  return clip.animation?.[KEY_PATHS.speed];
}

/** The rate at a time on the clip's content. */
export function rampRate(track: KeyTrack, t: Micros): number {
  return Number(trackValue(track, t));
}

/**
 * The stretches of a track, by where each starts: at every key, and where a hold jumps between two
 * (`cornerOf`). `still` says whether the value stays the same until the next one.
 */
export function stretchesOf(track: KeyTrack): { t: Micros; still: boolean }[] {
  return track.keys.flatMap(({ t, ease }, i) => {
    const next = track.keys[i + 1];
    if (!next) return [{ t, still: true }];
    if (cornerOf(ease) === undefined) return [{ t, still: isStill(track, i) }];
    return [0, ...jumpTimes(ease, next.t - t)].map((jump) => ({ t: t + jump, still: true }));
  });
}

/**
 * `∫ dc / rate(c)` between the first and last key. Cells end on the keys and on a hold's jump
 * (`stretchesOf`) and read the rate at their middle, so a held rate changes exactly where it should.
 */
function tableOf(track: KeyTrack): RampTable {
  const cached = tables.get(track);
  if (cached) return cached;
  const { keys } = track;
  const stops = stretchesOf(track);
  const contents = [keys[0]!.t];
  const times = [0];
  let elapsed = 0;
  for (let i = 1; i < stops.length; i++) {
    const from = stops[i - 1]!.t;
    const length = stops[i]!.t - from;
    const cells = Math.ceil(length / projectConfig.speed.rampCell);
    for (let cell = 0; cell < cells; cell++) {
      elapsed += length / cells / rampRate(track, from + ((cell + 0.5) * length) / cells);
      contents.push(from + ((cell + 1) * length) / cells);
      times.push(elapsed);
    }
  }
  const table = {
    contents,
    times,
    // The key's own: at its time the curve may have jumped already.
    firstRate: Number(keys[0]!.value),
    lastRate: rampRate(track, keys[keys.length - 1]!.t),
  };
  tables.set(track, table);
  return table;
}

/** `at` on the rising line `from`, read on `to`; past either end it runs on at those slopes. */
function across(
  from: readonly number[],
  to: readonly number[],
  at: number,
  slopeBefore: number,
  slopeAfter: number,
): number {
  const last = from.length - 1;
  if (at <= from[0]!) return to[0]! + (at - from[0]!) * slopeBefore;
  if (at >= from[last]!) return to[last]! + (at - from[last]!) * slopeAfter;
  let low = 0;
  let high = last;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (from[middle]! <= at) low = middle;
    else high = middle;
  }
  const share = (at - from[low]!) / (from[high]! - from[low]!);
  return to[low]! + (to[high]! - to[low]!) * share;
}

/** The ramp's own clock at a content time. */
function clockAt(table: RampTable, content: Micros): number {
  return across(table.contents, table.times, content, 1 / table.firstRate, 1 / table.lastRate);
}

/**
 * The timeline length of the content `from..to`, negative when `to` comes first. Before the first
 * key the first rate plays, after the last key the last one.
 */
export function rampTimeAt(track: KeyTrack, from: Micros, to: Micros): Micros {
  const table = tableOf(track);
  return Math.round(clockAt(table, to) - clockAt(table, from));
}

/** The content reached `elapsed` of timeline time after content `from`: `rampTimeAt`'s inverse. */
export function rampContentAt(track: KeyTrack, from: Micros, elapsed: Micros): Micros {
  const table = tableOf(track);
  const clock = clockAt(table, from) + elapsed;
  return Math.round(across(table.times, table.contents, clock, table.firstRate, table.lastRate));
}
