import { describe, expect, it } from "vitest";
import { keyframeConfig } from "../keyframe.config";
import { clampFactor } from "./stretch";

const { least } = keyframeConfig.stretch;

describe("clampFactor", () => {
  it("keeps keys that start inside their clip inside it, whichever way they are stretched", () => {
    const at = (time: number) => ({ time, start: 100, end: 500 });
    const keys = [at(200), at(300)];
    expect(clampFactor(keys, 200, 2)).toBe(2);
    expect(clampFactor(keys, 200, 9)).toBe(3);
    expect(clampFactor(keys, 200, -9)).toBe(-1);
    // From the clip's own edge there is no way through to the other side.
    expect(clampFactor([at(100), at(300)], 100, -1)).toBe(least);
    // One left outside by a trim doesn't limit the rest.
    expect(clampFactor([...keys, at(700)], 200, 9)).toBe(3);
  });
});
