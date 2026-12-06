import { describe, expect, it } from "vitest";
import type { Clip } from "@/modules/project";
import { matteTimeAt } from "./masks";

const S = 1_000_000;
const clip = (over: Partial<Clip> = {}): Clip =>
  ({ id: "c1", start: 5 * S, sourceIn: 2 * S, duration: 4 * S, ...over }) as Clip;

describe("matteTimeAt", () => {
  it("reads by source time", () => {
    expect(matteTimeAt(clip(), 6 * S, { from: 1 * S, to: 8 * S }, false)).toBe(2 * S);
  });

  it("speed 2 doubles the pace", () => {
    const fast = clip({ speed: { rate: 2, pitchCorrection: true, reversed: false } });
    expect(matteTimeAt(fast, 6 * S, { from: 1 * S, to: 10 * S }, false)).toBe(3 * S);
  });

  it("a reversed clip reads the reversed copy", () => {
    const back = clip({ speed: { rate: 1, pitchCorrection: true, reversed: true } });
    // 1 s into a clip playing 2..6 s backwards shows source 5 s, 4 s into the matte of 1..6 s; its
    // reversed copy is one frame (40 ms) longer than 5 s, and mirrors on that, as the picture's does.
    expect(matteTimeAt(back, 6 * S, { from: 1 * S, to: 6 * S }, true, 5.04 * S)).toBe(1.04 * S);
  });

  it("outside the tracked range is null", () => {
    const matte = { from: 3 * S, to: 4 * S };
    expect(matteTimeAt(clip(), 5.5 * S, matte, false)).toBeNull();
    expect(matteTimeAt(clip(), 7.5 * S, matte, false)).toBeNull();
    expect(matteTimeAt(clip(), 6.5 * S, matte, false)).toBe(0.5 * S);
  });
});
