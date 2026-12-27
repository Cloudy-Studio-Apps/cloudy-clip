import { describe, expect, it } from "vitest";
import type { HeardState } from "../preview.types";
import { heardPosition } from "./heard";

/** An element that started at 10 s, 100 ms ago, and reports the truth. */
function state(patch: Partial<HeardState> = {}): HeardState {
  const start = { position: 10, at: 0 };
  return { reported: 10.1, duration: 60, start, lead: 0, now: 100, rate: 1, ...patch };
}

describe("heardPosition", () => {
  it("takes off what WebKitGTK reports ahead in the graph, at any rate", () => {
    expect(heardPosition(state({ reported: 11.12 })).position).toBeCloseTo(10.1);
    expect(heardPosition(state({ reported: 12.24, rate: 2 })).position).toBeCloseTo(10.2);
  });

  it("still sees an element that is late, with a lead or without", () => {
    expect(heardPosition(state({ reported: 10, now: 400 })).position).toBeCloseTo(10);
    const late = heardPosition(state({ reported: 15.7, lead: 1, now: 5000 }));
    expect(late.position).toBeCloseTo(14.7);
  });

  it("averages a position reported in steps, so a step alone is never drift", () => {
    let lead = 0;
    // A lead of 1.02 s, reported in 40 ms steps, at 60 frames per second.
    const reported = (now: number) => 10 + Math.ceil((now / 1000 + 1) / 0.04) * 0.04;
    for (let now = 16; now < 500; now += 16) {
      lead = heardPosition(state({ reported: reported(now), now, lead })).lead;
    }
    expect(lead).toBeGreaterThan(1.005);
    expect(lead).toBeLessThan(1.035);
  });

  it("doesn't learn a lead long after the start", () => {
    expect(heardPosition(state({ reported: 15.5, now: 5000 })).position).toBeCloseTo(15.5);
  });

  it("follows the time since the start once the file reports its end, a second early", () => {
    const start = { position: 59.5, at: 0 };
    expect(heardPosition(state({ reported: 60, start, now: 200 })).position).toBeCloseTo(59.7);
    expect(heardPosition(state({ reported: 60, start, now: 900 })).position).toBe(60);
  });
});
