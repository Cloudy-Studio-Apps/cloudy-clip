/** A Loop as a few keys that repeat, where every turn it shows is the same. */
import { emptyTrack } from "@/modules/animation";
import { rampOf, trackValue, type KeyLoop, type KeyTrack } from "@/modules/project";
import type { FieldPlan, Stop } from "../motion.convert.types";
import { fitted } from "./convert.fit";
import { keysOf, tidied } from "./convert.track";

const REPEAT: KeyLoop = "loop";

/** The track with the keys of one turn and its rest, or undefined where that isn't the whole Loop: it ends in the clip, or the speed changes. */
export function repeatingTrack({ clip, field, moves, course }: FieldPlan): KeyTrack | undefined {
  const { delay, duration, rest = 0, times = Infinity } = clip.motion.loop!;
  const period = duration + rest;
  const end = clip.start + clip.duration;
  // On a speed ramp no two turns take as much of the clip's own time.
  if (delay + times * period < clip.duration || rampOf(clip)) return undefined;
  const next = clip.start + (delay < 0 ? ((delay % period) + period) % period : delay);
  // The first whole turn, or the one the clip starts in when no other fits.
  const from = delay < 0 && next + period > end ? next - period : next;
  const to = from + period;
  if (to >= end && from <= clip.start + Math.max(0, delay)) return undefined;

  const stop = (time: number): Stop => ({ time, key: course.toKey(time) });
  const inside = moves.flatMap((move) => [move.from, move.to]).filter((t) => t > from && t < to);
  const turn = [...new Set([from, ...inside, to])].sort((a, b) => a - b).map(stop);
  const always = { ...course, seen: { from, to } };
  // A turn that isn't a whole number of µs of the clip's own time: the shorter one is never late.
  for (const short of [0, 1]) {
    const last = turn.at(-1)!;
    const stops = [...turn.slice(0, -1), { ...last, key: last.key - short }];
    if (stops.some(({ key }, i) => i > 0 && key <= stops[i - 1]!.key)) return undefined;
    const pieces = stops.slice(1).flatMap((one, i) => fitted(always, stops[i]!, one));
    const keys = keysOf(course, tidied(pieces, new Set()), undefined, field.wrap, course.value(to));
    const track: KeyTrack = {
      ...emptyTrack(field),
      ...(delay < 0 && { before: REPEAT }),
      after: REPEAT,
      keys,
    };
    const fits = moves.every((move) =>
      [move.from, Math.floor((move.from + move.to) / 2)].every(
        (time) =>
          time < course.seen.from ||
          time >= course.seen.to ||
          course.same(Number(trackValue(track, course.toKey(time))), course.value(time)),
      ),
    );
    if (fits) return track;
  }
  return undefined;
}
