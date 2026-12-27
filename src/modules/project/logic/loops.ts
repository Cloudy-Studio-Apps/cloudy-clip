import type { Micros } from "@/core";
import type { KeyLoop, LoopKind } from "../project.types";

/** Played backwards, a jump shows this much after its mirrored time, which still has the later value. */
const JUMP_BACK: Micros = 1;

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
        ...jumps.map((t) => 2 * span - t + JUMP_BACK),
      ],
    }),
  },
  // Its laps are a loop's; the reader adds what each one gained.
  offset: loop,
};
