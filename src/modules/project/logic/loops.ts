import type { Micros } from "@/core";
import type { KeyLoop, LoopKind } from "../project.types";
import { projectConfig } from "../project.config";

/** `into` as a time within `0..period`, on both sides of 0. */
function within(into: Micros, period: Micros): Micros {
  const rest = into % period;
  return rest < 0 ? rest + period : rest;
}

const loop: LoopKind = {
  fold(into, span) {
    const at = within(into, span);
    return { into: at, laps: Math.round((into - at) / span) };
  },
  repeat: (keys, jumps, span) => ({ period: span, offsets: [...keys, ...jumps] }),
};

/** Every way a track repeats outside its keys, on either side. */
export const LOOPS: Record<KeyLoop, LoopKind> = {
  loop,
  pingpong: {
    fold(into, span) {
      const at = within(into, 2 * span);
      return { into: at <= span ? at : 2 * span - at, laps: Math.floor(into / span) };
    },
    repeat: (keys, jumps, span) => ({
      period: 2 * span,
      offsets: [
        ...keys,
        ...jumps,
        // Keys mirror exactly, so a Hold exports as it always has.
        ...keys.map((t) => 2 * span - t),
        ...jumps.map((t) => 2 * span - t + projectConfig.keys.jumpBack),
      ],
    }),
  },
  // Its laps are a loop's; the reader adds what each one gained.
  offset: loop,
};

/**
 * The times in `from..to`, in order and once each, at which a track that repeats by `kind` has its
 * `keys` and `jumps` again. Both are counted from `origin`, the first key; the last of `keys` is the
 * last one. One key repeats nothing.
 */
export function* repeatTimes(
  kind: KeyLoop,
  keys: readonly Micros[],
  jumps: readonly Micros[],
  origin: Micros,
  from: Micros,
  to: Micros,
): Generator<Micros, void> {
  const span = keys.at(-1) ?? 0;
  if (span <= 0) return;
  const { period, offsets } = LOOPS[kind].repeat(keys, jumps, span);
  const sorted = [...new Set(offsets)].sort((a, b) => a - b);
  let previous: Micros | undefined;
  for (let lap = origin + Math.floor((from - origin) / period) * period; lap <= to; lap += period) {
    for (const offset of sorted) {
      const t = lap + offset;
      // Where two laps meet, both have a key.
      if (t >= from && t <= to && t !== previous) yield (previous = t);
    }
  }
}
