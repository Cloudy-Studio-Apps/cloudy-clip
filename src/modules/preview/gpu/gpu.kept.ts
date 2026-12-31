import type { Kept } from "./gpu.types";

/** Things kept by key, the least recently used let go past `cap`, only by `trim`. */
export function createKept<T>(cap: number, drop: (item: T) => void): Kept<T> {
  // The map's order is the least recently used first.
  const held = new Map<string, T>();
  const set = (key: string, item: T) => {
    held.delete(key);
    held.set(key, item);
  };
  return {
    get(key) {
      const item = held.get(key);
      if (item !== undefined) set(key, item);
      return item;
    },
    set,
    trim() {
      for (const [key, item] of held) {
        if (held.size <= cap) return;
        drop(item);
        held.delete(key);
      }
    },
    clear() {
      for (const item of held.values()) drop(item);
      held.clear();
    },
  };
}
