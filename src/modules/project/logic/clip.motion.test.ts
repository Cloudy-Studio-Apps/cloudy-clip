import { expect, it } from "vitest";
import { seedProject } from "../project.testing";
import type { Clip, ClipMotion, EdgeBlock } from "../project.types";
import { motionAt, placedClip } from "./clip.motion";
import { joinMotion, splitMotion } from "./clip.motion.spans";

const S = 1_000_000;

const edge = (channels: EdgeBlock["channels"], more: Partial<EdgeBlock> = {}): EdgeBlock => ({
  preset: "test",
  duration: S,
  delay: 0,
  options: {},
  ease: { kind: "linear" },
  channels,
  ...more,
});

/** A 10 s clip starting at 2 s, so clip time and timeline time differ. */
const clip = (motion?: ClipMotion): Clip => ({
  id: "a",
  trackId: "v1",
  kind: "media",
  start: 2 * S,
  sourceIn: 0,
  duration: 10 * S,
  props: {},
  ...(motion && { motion }),
});
const state = seedProject({ format: { width: 1000, height: 2000, fps: 30 } });

it("joinMotion plays a cut In on as before when its two later pieces are joined", () => {
  const whole = clip({ in: edge([{ field: "x", away: -1 }], { duration: 2 * S }) });
  const later = (from: Clip, offset: number, duration: number): Clip => ({
    ...from,
    start: from.start + offset,
    duration,
    motion: splitMotion(state, from, offset).right,
  });
  const middle = later(whole, S, 9 * S);
  const last = later(middle, S / 2, 8.5 * S);
  const kept = splitMotion(state, middle, S / 2).left;
  const joined = { ...middle, motion: joinMotion(kept, last.motion) };
  for (const at of [3.2 * S, 3.7 * S, 5 * S]) {
    expect(motionAt(state, joined, at)).toEqual(motionAt(state, whole, at));
  }
});

it("turns a card by its In, and leaves a clip without space as it was", () => {
  const turning = clip({ in: edge([{ field: "turn", away: 90 }]) });
  expect(placedClip(state, turning, 2.5 * S).space).toEqual({ turn: 45, tilt: 0, depth: 0 });
  expect("space" in placedClip(state, turning, 4 * S)).toBe(false);
  const plain = clip();
  expect(placedClip(state, plain, 2.5 * S)).toBe(plain);
  const fading = clip({ in: edge([{ field: "opacity", away: 0 }]) });
  expect("space" in placedClip(state, fading, 2.5 * S)).toBe(false);
});
