import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createLogger, createPointRegistry } from "@/core";
import { createCurveList } from "./keyframe.curves";
import { keyframeConfig } from "./keyframe.config";

const { storageKey } = keyframeConfig.curves;
const ease = { kind: "bezier", x1: 0.1, y1: 0.2, x2: 0.3, y2: 0.4 } as const;
const stored = new Map<string, string>();
const create = () => createCurveList(createPointRegistry(), createLogger("test"));
const saved = () =>
  create()
    .list()
    .filter((c) => c.source === "saved")
    .map((c) => c.label);

beforeEach(() => {
  stored.clear();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("saved curves", () => {
  it("drops a broken entry alone, so the next save keeps the rest", () => {
    const curves = [
      { id: "a", label: "Good", ease },
      { id: "b", label: "Broken", ease: { kind: "bezier", x1: 9 } },
      { id: "c", label: "Units", ease: { kind: "value", x1: 0, v1: 0, x2: 1, v2: 0 } },
    ];
    stored.set(storageKey, JSON.stringify({ curves }));
    create().save("New", ease);
    expect(saved()).toEqual(["Good", "New"]);
  });

  it("puts removed curves back where they were, undone in any order", () => {
    const list = create();
    const own = ["A", "B", "C"].map((label) => list.save(label, ease));
    const [a, b] = [own[0]!, own[1]!];
    for (const gone of [
      [a, b],
      [b, a],
    ]) {
      for (const back of [
        [a, b],
        [b, a],
      ]) {
        gone.forEach(({ id }) => list.remove(id));
        back.forEach((curve) => list.restore(curve));
        const names = list.list().filter((c) => c.source === "saved");
        expect(names.map((c) => c.label)).toEqual(["A", "B", "C"]);
      }
    }
  });
});
