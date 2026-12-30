import { describe, expect, it } from "vitest";
import type { KeyEase } from "../project.types";
import {
  EASE_PRESETS,
  easeProgress,
  easeValue,
  kindOf,
  mirrorEase,
  presetEase,
  presetOf,
  splitEase,
} from "./ease";
import { easeOfHandles, segmentHandles } from "./handles";
import { keyEase } from "./keys.schema";

const CURVES: Record<string, KeyEase> = {
  linear: { kind: "linear" },
  ease: { kind: "bezier", x1: 0.42, y1: 0, x2: 0.58, y2: 1 },
  strong: { kind: "bezier", x1: 1, y1: 0, x2: 0, y2: 1 },
  anticipate: { kind: "bezier", x1: 0.36, y1: 0, x2: 0.66, y2: -0.56 },
  overshoot: { kind: "bezier", x1: 0.34, y1: 1.56, x2: 0.64, y2: 1 },
  value: { kind: "value", x1: 0.3, v1: 80, x2: 0.7, v2: -40 },
  curve: {
    kind: "curve",
    parts: [
      { x1: 0.1, y1: 0, x2: 0.3, y2: 1.2, x: 0.4, y: 1.2 },
      { x1: 0.6, y1: 1.2, x2: 0.8, y2: 1, x: 1, y: 1 },
    ],
  },
};
const UNCUTTABLE: KeyEase[] = [
  { kind: "named", name: "bounce" },
  { kind: "spring", bounces: 3, decay: 5 },
  { kind: "steps", count: 6 },
];

/** Both halves of a curve cut at `cut` play what the whole one did, on a move from 0 to 100. */
function expectSameMotion(ease: KeyEase, cut: number) {
  const middle = easeValue(ease, cut, 0, 100);
  const [left, right] = splitEase(ease, cut, 100);
  for (let i = 0; i <= 50; i++) {
    const u = i / 50;
    const now =
      u <= cut
        ? easeValue(left, u / cut, 0, middle)
        : easeValue(right, (u - cut) / (1 - cut), middle, 100);
    expect(Math.abs(now - easeValue(ease, u, 0, 100))).toBeLessThan(0.01); // 0.0001 of the change
  }
  for (const half of [left, right]) if (half) expect(keyEase.safeParse(half).success).toBe(true);
}

describe("ease", () => {
  it("runs every preset from 0 to 1", () => {
    for (const { ease } of EASE_PRESETS.filter(({ ease }) => ease.kind !== "hold")) {
      expect(easeProgress(ease, 0)).toBeCloseTo(0);
      expect(easeProgress(ease, 1)).toBeCloseTo(1);
    }
  });

  it("holds until the end", () => expect(easeProgress({ kind: "hold" }, 0.99)).toBe(0));

  it("a hold jumps where it says", () => {
    const at = (u: number, jump?: number) =>
      easeProgress({ kind: "hold", ...(jump !== undefined && { at: jump }) }, u);
    expect([at(0.2499, 0.25), at(0.25, 0.25), at(1, 0.25)]).toEqual([0, 1, 1]);
    expect([at(0), at(0.999999), at(1)]).toEqual([0, 0, 1]);
    expect([at(0, 0), at(0.5, 0), at(1, 0)]).toEqual([1, 1, 1]);
    // Every end has one way to be written, or the strip wouldn't know the preset.
    expect(keyEase.parse({ kind: "hold", at: 1 })).toEqual({ kind: "hold" });
    for (const jump of [-0.1, 1.1, NaN, Infinity]) {
      expect(keyEase.safeParse({ kind: "hold", at: jump }).success).toBe(false);
    }
  });

  it("a cut hold plays the same", () => {
    for (const cut of [0.3, 0.6, 0.8]) expectSameMotion({ kind: "hold", at: 0.6 }, cut);
    const [hold, jump] = [presetEase("hold")!, presetEase("jump")!];
    for (const ease of [hold, jump]) expectSameMotion(ease, 0.5);
    expect(splitEase(hold, 0.5)).toEqual([hold, hold]);
    expect(splitEase(jump, 0.5)).toEqual([jump, hold]);
  });

  it("a mirrored hold is the hold played backwards", () => {
    const ease: KeyEase = { kind: "hold", at: 0.25 };
    expect(mirrorEase(ease)).toEqual({ kind: "hold", at: 0.75 });
    // Between the moments of the jump, which belong to what comes after it both ways.
    for (let i = 0; i < 50; i++) {
      const u = (i + 0.4) / 50;
      expect(easeValue(mirrorEase(ease), u, 100, 0)).toBe(easeValue(ease, 1 - u, 0, 100));
    }
    expect(mirrorEase(presetEase("hold"))).toEqual(presetEase("jump"));
    expect(mirrorEase(presetEase("jump"))).toEqual(presetEase("hold"));
  });

  it("overshoots with Overshoot", () => {
    const over = EASE_PRESETS.find((p) => p.id === "overshoot")!.ease;
    expect(Math.max(...[0.5, 0.6, 0.7, 0.8].map((u) => easeProgress(over, u)))).toBeGreaterThan(1);
  });

  it("names a handmade curve custom", () =>
    expect(presetOf({ kind: "bezier", x1: 0.1, y1: 0.2, x2: 0.3, y2: 0.4 })).toBe("custom"));

  it("names every preset by itself, and a missing ease linear", () => {
    for (const { id, ease } of EASE_PRESETS) expect(presetOf(ease)).toBe(id);
    expect(presetOf(undefined)).toBe("linear");
  });

  it("runs every kind from 0 to 1", () => {
    for (const ease of [...Object.values(CURVES), ...UNCUTTABLE, { kind: "hold" } as const]) {
      expect(easeProgress(ease, 0)).toBeCloseTo(0);
      expect(easeProgress(ease, 1)).toBeCloseTo(1);
    }
  });

  it("refuses a curve that goes back in time, a part too thin and too many parts", () => {
    const line = (from: number, x: number) => ({ x1: from, y1: from, x2: x, y2: x, x, y: x });
    const evenly = (count: number) =>
      Array.from({ length: count }, (_, i) => line(i / count, (i + 1) / count));
    expect(keyEase.safeParse({ kind: "curve", parts: evenly(16) }).success).toBe(true);
    const refused: KeyEase[] = [
      { kind: "bezier", x1: 1.2, y1: 0, x2: -0.2, y2: 1 },
      { kind: "bezier", x1: -0.1, y1: 0, x2: 0.5, y2: 1 },
      { kind: "curve", parts: [line(0, 0.5), line(0.5, 0.5000005), line(0.5000005, 1)] },
      { kind: "curve", parts: evenly(17) },
      { kind: "steps", count: 0 },
      { kind: "steps", count: 1.5 },
      { kind: "steps", count: 101 },
      { kind: "spring", bounces: 11, decay: 5 },
    ];
    for (const ease of refused) expect(keyEase.safeParse(ease).success).toBe(false);
  });

  it.each(Object.entries(CURVES))("cutting %s changes nothing", (_, ease) => {
    for (const cut of [0.15, 0.5, 0.85]) expectSameMotion(ease, cut);
  });

  it("cutting a curve right next to where it crosses its target keeps the motion", () => {
    const ease = CURVES.curve!;
    let low = 0.2;
    let high = 0.4;
    for (let i = 0; i < 50; i++) {
      const mid = (low + high) / 2;
      if (easeValue(ease, mid, 0, 100) < 100) low = mid;
      else high = mid;
    }
    for (const cut of [low - 1e-5, low + 1e-5]) expectSameMotion(ease, cut);
  });

  it("a strong curve cut again next to an end can still be saved", () => {
    for (const half of splitEase(CURVES.strong, 0.5, 100)) {
      for (const cut of [1e-8, 1 - 1e-8]) {
        for (const again of splitEase(half, cut, 50)) {
          expect(keyEase.safeParse(again).success).toBe(true);
        }
      }
    }
  });

  it("a cut where half of the move comes back to its start keeps the motion", () => {
    const ease = CURVES.anticipate!;
    let low = 0.3;
    let high = 1;
    for (let i = 0; i < 50; i++) {
      const mid = (low + high) / 2;
      if (easeValue(ease, mid, 0, 100) < 0) low = mid;
      else high = mid;
    }
    expect(splitEase(ease, low, 100)[0]?.kind).toBe("value");
    expectSameMotion(ease, low);
    expect(splitEase(ease, low)[0]?.kind).toBe("linear");
  });

  it("gives back the curve its handles came from", () => {
    for (const { ease } of EASE_PRESETS.filter(({ ease }) => ease.kind === "bezier")) {
      for (const change of [1, -200]) {
        expect(easeOfHandles(segmentHandles(ease, change)!, change)).toEqual(ease);
      }
    }
    const handles = { out: { x: 0.2, v: 30 }, in: { x: 0.8, v: 30 } };
    expect(easeOfHandles(handles, 0)).toEqual({ kind: "value", x1: 0.2, v1: 30, x2: 0.8, v2: 30 });
    // Flat handles on a falling value: 0, never -0, which would be saved in the project.
    const flat = { out: { x: 0.2, v: 0 }, in: { x: 0.8, v: 0 } };
    expect(easeOfHandles(flat, -200)).toEqual({ kind: "bezier", x1: 0.2, y1: 0, x2: 0.8, y2: 1 });
  });

  it("never rounds a curve on the limit into one that goes back in time", () => {
    const handles = { out: { x: 0.3750985552070817, v: 0 }, in: { x: -0.3316562327984205, v: 0 } };
    for (const change of [1, 0]) {
      expect(keyEase.safeParse(easeOfHandles(handles, change)).success).toBe(true);
    }
  });

  it("keeps the numbers saved projects have for Ease", () => {
    const ease = EASE_PRESETS.find(({ id }) => id === "ease")!.ease;
    expect(ease).toEqual({ kind: "bezier", x1: 0.42, y1: 0, x2: 0.58, y2: 1 });
  });

  it("mirrors every curve", () => {
    for (const ease of Object.values(CURVES)) {
      for (let i = 0; i <= 50; i++) {
        const u = i / 50;
        const back = easeValue(mirrorEase(ease), u, 100, 0);
        expect(back).toBeCloseTo(easeValue(ease, 1 - u, 0, 100), 2);
      }
    }
  });

  it("a knob left where it is changes nothing, and pulled anywhere gives a curve that can be saved", () => {
    for (const id of ["spring", "steps"]) {
      const ease = presetEase(id)!;
      const knob = kindOf(ease).knob!;
      const { u: time, p: height } = knob.at(ease)!;
      expect(knob.pull(ease, { u: time, p: height })).toEqual(ease);
      // Worked out again from the point, not only kept.
      expect(knob.pull(ease, { u: time + 1e-9, p: height + 1e-9 })).toEqual(ease);
      for (const u of [-1, 0, 0.001, 0.3, 1, 2]) {
        for (const p of [-3, 0, 1, 1.4, 50, undefined]) {
          const pulled = knob.pull(ease, { u, p });
          expect(keyEase.safeParse(pulled).success).toBe(true);
          expect(presetOf(pulled)).toBe(id);
        }
      }
    }
    // Numbers between two steps, as an agent can write them.
    const fine: KeyEase = { kind: "spring", bounces: 3.3, decay: 3.1416 };
    const knob = kindOf(fine).knob!;
    expect(knob.pull(fine, knob.at(fine)!)).toEqual(fine);
  });
});
