import type { Kept } from "../text.draw.types";

/** Keeps the `most` things last asked for, so what didn't change isn't made again. */
export function createKept<T>(most: number): Kept<T> {
  const kept = new Map<string, T>();
  return (key, make) => {
    const value = kept.has(key) ? kept.get(key)! : make();
    // Last in the map is last asked for.
    kept.delete(key);
    kept.set(key, value);
    if (kept.size > most) kept.delete(kept.keys().next().value!);
    return value;
  };
}
