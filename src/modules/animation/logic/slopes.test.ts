import { describe, expect, it } from "vitest";
import { presetEase, segmentHandles, type KeyEase, type KeyTrack } from "@/modules/project";
import type { KeySide } from "../animation.sides.types";
import type { KeyOwner } from "../animation.types";
import { withoutSide, withSide } from "./shaping";
import { sideHandle } from "./slopes";

const S = 1_000_000;
const same = (time: number) => time;
const owner = { start: 0, end: 10 * S, toKeyTime: same, toTimeline: same } as unknown as KeyOwner;

/** Two keys 2 s apart, with this curve between them. */
const between = (from: number, to: number, ease?: KeyEase): KeyTrack => ({
  blend: "number",
  keys: [
    { id: "a", t: 0, value: from, ...(ease && { ease }) },
    { id: "b", t: 2 * S, value: to },
  ],
});
const side = (track: KeyTrack, which: KeySide) =>
  sideHandle(owner, track, which === "out" ? 0 : 1, which)!;

describe("the handles of a key's sides", () => {
  it("has a finite speed where a handle has no reach", () => {
    expect(side(between(0, 100, presetEase("snap")), "out").speed).toBeCloseTo(312.5);
    const short: KeyEase = { kind: "bezier", x1: 0, y1: 0, x2: 0.5, y2: 1 };
    expect(side(between(0, 100, short), "out").speed).toBeCloseTo(100);
    const eases: (KeyEase | undefined)[] = [
      undefined,
      short,
      { kind: "bezier", x1: 0, y1: 1, x2: 0, y2: 0 },
      { kind: "bezier", x1: 1, y1: 0, x2: 1, y2: 0 },
      presetEase("hold"),
      presetEase("bounce"),
      presetEase("elastic"),
    ];
    for (const ease of eases) {
      const track = between(0, 100, ease);
      expect(Number.isFinite(side(track, "out").speed)).toBe(true);
      expect(Number.isFinite(side(track, "in").speed)).toBe(true);
    }
    // Hold stands still up to its jump.
    expect(side(between(0, 100, presetEase("hold")), "in").speed).toBe(0);
  });

  it("takes one handle off and leaves the other", () => {
    for (const to of [100, 0]) {
      const out = withoutSide(side(between(0, to, presetEase("ease")), "out"));
      expect(out).toEqual(presetEase("out"));
      expect(withoutSide(side(between(0, to, out), "in"))).toEqual({ kind: "linear" });
      // Between equal keys nothing moves yet, but the handle left keeps its shape for later.
      const over = presetEase("overshoot");
      expect(withoutSide(side(between(0, to, over), "in"))).toEqual({ ...over, x2: 1, y2: 1 });
    }
  });

  it("keeps a handle's size on a tiny change", () => {
    const change = 5.0001 - 5;
    const ease = withSide(side(between(5, 5.0001), "out"), { x: 0.3, v: 40 });
    expect(Math.abs(segmentHandles(ease, change)!.out.v - 40)).toBeLessThan(0.01);
  });
});
