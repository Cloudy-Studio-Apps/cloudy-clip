import { describe, expect, it } from "vitest";
import type { KeyOwner } from "@/modules/animation";
import { keyEase, presetEase, trackValue, type KeyEase, type KeyTrack } from "@/modules/project";
import { keyframeConfig } from "../keyframe.config";
import { withSide } from "./shaping";
import { sideHandle } from "./slopes";
import { GRAPH_VIEWS } from "./views";

const S = 1_000_000;
/** A clip at twice its speed: its keys are on a clock that runs 2 s for each one of the timeline. */
const owner = {
  start: 0,
  end: 10 * S,
  toKeyTime: (time: number) => time * 2,
  toTimeline: (t: number) => t / 2,
} as unknown as KeyOwner;

/** From 100 to 0 in 2 s of the timeline. */
const falling = (ease: KeyEase): KeyTrack => ({
  blend: "number",
  keys: [
    { id: "a", t: 0, value: 100, ease },
    { id: "b", t: 4 * S, value: 0 },
  ],
});
const leaving = (ease: KeyEase) => sideHandle(owner, falling(ease), 0, "out")!;
const pulledTo = (ease: KeyEase, reach: number, height: number) => {
  const side = leaving(ease);
  return withSide(side, GRAPH_VIEWS.speed.pulled(side, reach, height, 100));
};

describe("the speed view", () => {
  const set = () => pulledTo(presetEase("ease")!, 0.4, -80);

  it("a speed set on a handle is the speed the value then has", () => {
    const ease = set();
    expect(Math.abs(leaving(ease).speed + 80)).toBeLessThan(0.1);
    const seconds = 0.001;
    const after = trackValue(falling(ease), owner.toKeyTime(seconds * S)) as number;
    expect(Math.abs((after - 100) / seconds + 80)).toBeLessThan(1);
  });

  it("sideways keeps the speed", () => {
    const side = leaving(set());
    const ease = pulledTo(set(), 0.7, GRAPH_VIEWS.speed.handleAt(side, 100));
    expect(leaving(ease).reach).toBeCloseTo(0.7);
    expect(Math.abs(leaving(ease).speed + 80)).toBeLessThan(0.1);
  });

  it("never saves a speed that isn't a number", () => {
    const ease = pulledTo(presetEase("ease")!, 0, -80);
    expect(keyEase.safeParse(ease).success).toBe(true);
    expect(ease).toMatchObject({ x1: keyframeConfig.graph.leastReach });
  });
});
