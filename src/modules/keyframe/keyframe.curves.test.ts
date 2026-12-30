import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createLogger, createPointRegistry } from "@/core";
import { createCurveList } from "./keyframe.curves";
import { keyframeConfig } from "./keyframe.config";

const { storageKey, nameMax } = keyframeConfig.curves;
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

  it("numbers a name in use, within the maximum", () => {
    const list = create();
    expect(list.save(" linear ", ease).label).toBe("linear 2");
    const long = "x".repeat(nameMax + 5);
    list.save(long, ease);
    expect(list.save(long, ease).label).toBe(`${"x".repeat(nameMax - 2)} 2`);
  });

  it("names a curve by an exact match, then by its family", () => {
    const list = create();
    for (const { id, ease: own } of list.list()) expect(list.nameOf(own)?.id).toBe(id);
    expect(list.nameOf(undefined)?.id).toBe("linear");
    expect(list.nameOf(ease)).toBeUndefined();
    const spring = { kind: "spring", bounces: 1, decay: 2 } as const;
    expect(list.nameOf(spring)?.id).toBe("spring");
    expect(list.nameOf(spring)?.source).toBe("builtin");
    const { id } = list.save("Mine", spring);
    expect(list.nameOf(spring)?.id).toBe(id);
  });
});
