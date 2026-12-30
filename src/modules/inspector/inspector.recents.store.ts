import { createStore } from "zustand/vanilla";
import { inspectorConfig } from "./inspector.config";
import { pushRecent } from "./logic/recents";
import type { RecentColors } from "./inspector.types";

const { most, storageKey } = inspectorConfig.recents;

function load(): string[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw.filter((c): c is string => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c));
  } catch {
    return [];
  }
}

function save(colors: string[]): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify(colors));
  } catch {
    // Storage can be blocked; the list then lives for this session only.
  }
}

/** Creates the recent colors of one kernel, read from `localStorage` (failures are ignored). */
export function createRecentColors(): RecentColors {
  const store = createStore<{ colors: string[] }>()(() => ({ colors: load().slice(0, most) }));
  return {
    store,
    push(color) {
      const colors = pushRecent(store.getState().colors, color);
      store.setState({ colors });
      save(colors);
    },
  };
}
