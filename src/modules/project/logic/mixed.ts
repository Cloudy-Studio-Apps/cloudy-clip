// Values part of the way from one to another: numbers, colors, and lists and objects of them.
import { clamp, isPlainObject, lerp } from "@/core";
import type { KeyValue } from "../project.types";

function channels(hex: string): [number, number, number] | null {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return null;
  return [parseInt(m[1]!, 16), parseInt(m[2]!, 16), parseInt(m[3]!, 16)];
}

/** Two `#rrggbb` colors channel by channel; any other text is `a`. */
export function mixedText(a: string, b: string, p: number): string {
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
export function mixed(a: KeyValue, b: KeyValue, p: number): KeyValue {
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
