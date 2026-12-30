import { clamp, clamp01, isPlainObject, lerp } from "@/core";
import type { BlendKind, KeyEase, KeyTrack, KeyValue } from "../project.types";
import { easeProgress, easeValue } from "./ease";

function channels(hex: string): [number, number, number] | null {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return null;
  return [parseInt(m[1]!, 16), parseInt(m[2]!, 16), parseInt(m[3]!, 16)];
}

/** Two `#rrggbb` colors channel by channel; any other text is `a`. */
function mixedText(a: string, b: string, p: number): string {
  const from = channels(a);
  const to = channels(b);
  if (!from || !to) return a;
  const hex = from.map((c, i) =>
    clamp(Math.round(lerp(c, to[i]!, p)), 0, 255)
      .toString(16)
      .padStart(2, "0"),
  );
  return `#${hex.join("")}`;
}

/** Two values of one shape member by member, as new lists and objects; `a` when shapes differ. */
function mixed(a: KeyValue, b: KeyValue, p: number): KeyValue {
  if (typeof a === "number" && typeof b === "number") return lerp(a, b, p);
  if (typeof a === "string" && typeof b === "string") return mixedText(a, b, p);
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length ? a.map((member, i) => mixed(member, b[i]!, p)) : a;
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const members = Object.entries(a);
    const alike =
      members.length === Object.keys(b).length && members.every(([key]) => Object.hasOwn(b, key));
    return alike
      ? Object.fromEntries(members.map(([key, member]) => [key, mixed(member, b[key]!, p)]))
      : a;
  }
  return a;
}

/** The progress of an ease at the share `u` of a segment's time, held to 0..1 on a `bounded` track. */
export function blendProgress(track: KeyTrack, ease: KeyEase | undefined, u: number): number {
  const p = easeProgress(ease, u);
  return track.bounded ? clamp01(p) : p;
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
