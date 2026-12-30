import { clamp, clamp01 } from "@/core";
import type { BlendKind, KeyEase, KeyTrack, KeyValue, Paint } from "../project.types";
import { cornerOf, easeProgress, easeValue } from "./ease";
import { mixed, mixedText } from "./mixed";
import { matchPaints } from "./paint";

/** The progress of an ease at the share `u` of a segment's time, held to 0..1 on a `bounded` track or blend. */
export function blendProgress(track: KeyTrack, ease: KeyEase | undefined, u: number): number {
  const p = easeProgress(ease, u);
  return track.bounded || BLENDS[track.blend].bounded ? clamp01(p) : p;
}

/**
 * Every way values blend between two keys. Closed on purpose, like `EASE_KINDS`: a project plays
 * without any addon, whose values blend as plain data (`mix`).
 */
export const BLENDS: { [K in KeyTrack["blend"]]: BlendKind } = {
  number: {
    between: (_, a, b, u) =>
      typeof a.value === "number" && typeof b.value === "number"
        ? easeValue(a.ease, u, a.value, b.value)
        : a.value,
  },
  color: {
    between: (_, a, b, u) =>
      typeof a.value === "string" && typeof b.value === "string"
        ? mixedText(a.value, b.value, easeProgress(a.ease, u))
        : a.value,
  },
  step: { between: (_, a) => a.value },
  mix: {
    between: (track, a, b, u) => mixed(a.value, b.value, blendProgress(track, a.ease, u)),
  },
  paint: {
    // A stop can't leave the bar.
    bounded: true,
    between: (track, a, b, u) => {
      const p = blendProgress(track, a.ease, u);
      // At the ends the keys' values stay untouched.
      if (p === 0) return a.value;
      const [from, to] = [a.value as Paint, b.value as Paint];
      // The shape changes at the next key, though a curve may reach 1 before it; one that jumps doesn't wait.
      const reshapes = typeof from === "object" && typeof to === "object" && from.type !== to.type;
      if (p === 1 && (!reshapes || cornerOf(a.ease) !== undefined)) return b.value;
      if (typeof from === "string" && typeof to === "string") return mixedText(from, to, p);
      const [x, y] = matchPaints(from, to);
      return mixed(x as unknown as KeyValue, y as unknown as KeyValue, p);
    },
  },
};

/**
 * A number of the track brought into its range: by the fewest whole turns of `wrap` when it has
 * one, else stopping at `min` or `max`.
 */
export function inRange(
  { min = -Infinity, max = Infinity, wrap }: Pick<KeyTrack, "min" | "max" | "wrap">,
  value: number,
): number {
  if (!wrap) return clamp(value, min, max);
  const past = value > max ? value - max : value < min ? value - min : 0;
  const turned = value - Math.sign(past) * Math.ceil(Math.abs(past) / wrap) * wrap;
  // A range narrower than a turn may hold none of them.
  return clamp(turned, min, max);
}
