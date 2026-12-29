import { describe, expect, it } from "vitest";
import { frameTime, nearestFrame, stepFrames } from "./frames";

describe("frames", () => {
  it("steps to the frames the export draws, far into a timeline", () => {
    const at = frameTime(18_000, 30); // ten minutes
    expect(at).toBe(600_000_000);
    expect(stepFrames(at, 1, 30)).toBe(frameTime(18_001, 30));
    expect(stepFrames(stepFrames(at, 1, 30), -1, 30)).toBe(at);
    expect(nearestFrame(at + 10_000, 30)).toBe(at);
  });

  it("steps from between two frames onto the next one that way, and stops at 0", () => {
    expect(stepFrames(40_000, 1, 30)).toBe(66_667);
    expect(stepFrames(40_000, -1, 30)).toBe(33_333);
    expect(stepFrames(33_333, -10, 30)).toBe(0);
  });
});
