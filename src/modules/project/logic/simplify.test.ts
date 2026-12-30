import { describe, expect, it } from "vitest";
import { simplify } from "./simplify";

const S = 1_000_000;

describe("simplify", () => {
  type Point = { at: number; value: number };
  const FRAME = S / 60;

  /** The farthest any point is from the line drawn through the kept ones. */
  const farthest = (points: readonly Point[], kept: readonly Point[]) => {
    let next = 1;
    return Math.max(
      ...points.map(({ at, value }) => {
        while (kept[next]!.at < at) next++;
        const a = kept[next - 1]!;
        const b = kept[next]!;
        return Math.abs(value - (a.value + ((b.value - a.value) * (at - a.at)) / (b.at - a.at)));
      }),
    );
  };

  it("keeps a fader pass within the tolerance, however slowly it bends", () => {
    let seed = 1;
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let pass = 0; pass < 50; pass++) {
      const points: Point[] = [];
      let value = 0;
      let speed = 0;
      for (let i = 0; i < 1200; i++) {
        if (random() < 0.03) speed = random() < 0.4 ? 0 : (random() - 0.5) * 60;
        value = Math.min(12, Math.max(-60, value + speed / 60));
        points.push({ at: Math.round(i * FRAME), value });
      }
      expect(farthest(points, simplify(points, 0.5))).toBeLessThanOrEqual(0.5 + 1e-9);
    }
  });

  it("writes a ramp and a hold as three points", () => {
    const points = Array.from({ length: 181 }, (_, i) => ({
      at: Math.round(i * FRAME),
      value: Math.max(-20, (-20 * i) / 60),
    }));
    const kept = simplify(points, 0.5);
    expect(kept).toHaveLength(3);
    expect(farthest(points, kept)).toBeLessThanOrEqual(0.5);
  });

  it("keeps both sides of a jump", () => {
    const points = [0, 1, 1, 2].map((at, i) => ({ at: at * S, value: i < 2 ? 0 : 0.1 }));
    expect(simplify(points, 0.5)).toEqual(points);
  });
});
