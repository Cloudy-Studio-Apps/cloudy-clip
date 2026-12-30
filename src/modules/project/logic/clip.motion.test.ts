import { describe, expect, it } from "vitest";
import { seedProject } from "../project.testing";
import type { Clip, ClipMotion, EdgeBlock, KeyEase } from "../project.types";
import { motionAt, placedClip } from "./clip.motion";
import { joinMotion, motionSpans, splitMotion } from "./clip.motion.spans";
import { presetEase } from "./ease";

const S = 1_000_000;
const format = { width: 1000, height: 2000, fps: 30 };
const linear: KeyEase = { kind: "linear" };

const edge = (channels: EdgeBlock["channels"], more: Partial<EdgeBlock> = {}): EdgeBlock => ({
  preset: "test",
  duration: S,
  delay: 0,
  options: {},
  ease: linear,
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
const state = seedProject({ format });
/** What motion adds `t` after the clip's start. */
const pose = (motion: ClipMotion, t: number, project = state) =>
  motionAt(project, clip(motion), 2 * S + t);

describe("motionAt", () => {
  it("brings a clip in from one frame width to the left, and adds nothing once there", () => {
    const motion = { in: edge([{ field: "x", away: -1 }]) };
    expect(pose(motion, 0)!.x).toBe(-1000);
    expect(pose(motion, S / 2)!.x).toBe(-500);
    expect(pose(motion, S)).toBeUndefined();
  });

  it("swings past rest with Overshoot, but never over full opacity", () => {
    const motion = {
      in: edge(
        [
          { field: "x", away: -1 },
          { field: "opacity", away: 0 },
        ],
        { ease: presetEase("overshoot")! },
      ),
    };
    const late = pose(motion, 0.7 * S)!;
    expect(late.x).toBeGreaterThan(0);
    expect(late.opacity).toBe(1);
  });

  it("is at rest from the share of the progress `by` says", () => {
    const motion = { in: edge([{ field: "opacity", away: 0, by: 0.25 }]) };
    expect(pose(motion, S / 8)!.opacity).toBeCloseTo(0.5);
    expect(pose(motion, S / 4)!.opacity).toBe(1);
  });

  it("shrinks In and Out in proportion on a clip too short for both", () => {
    const motion = {
      in: edge([], { duration: 12 * S, delay: 3 * S }),
      out: edge([], { duration: 5 * S }),
    };
    expect(motionSpans(clip(motion))).toEqual({
      in: { from: 1.5 * S, to: 7.5 * S },
      out: { from: 7.5 * S, to: 10 * S },
    });
  });

  it("shows a live motion alone: a part it doesn't have is gone", () => {
    const saved = clip({ in: edge([{ field: "x", away: -1 }]) });
    expect(motionAt(state, saved, 2 * S, {})).toBeUndefined();
  });

  it("plays nothing on an edge with a junction, and the other edge", () => {
    const motion = {
      in: edge([{ field: "x", away: -1 }], { delay: S }),
      out: edge([{ field: "x", away: 1 }]),
    };
    const joined = seedProject({
      format,
      clips: { a: clip(motion), z: { ...clip(), id: "z" } },
      junctions: {
        j: {
          id: "j",
          kind: "transition",
          trackId: "v1",
          leftClipId: "z",
          rightClipId: "a",
          duration: S,
          props: {},
        },
      },
    });
    expect(pose(motion, 0, joined)).toBeUndefined();
    expect(pose(motion, 9.5 * S, joined)!.x).toBe(500);
    // Without its other clip a transition doesn't play, so In does.
    const other = { ...clip(), id: "z" };
    const without: Record<string, Clip>[] = [{}, { z: { ...other, disabled: true } }];
    for (const clips of without) {
      const alone = { ...joined, clips: { a: clip(motion), ...clips } };
      expect(pose(motion, 1.5 * S, alone)!.x).toBe(-500);
    }
  });
});

describe("joinMotion", () => {
  it("plays a cut In on as before when its two later pieces are joined", () => {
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
});

describe("placedClip", () => {
  it("gives back a clip without motion as the same object", () => {
    const still = clip();
    expect(placedClip(state, still, 2 * S)).toBe(still);
  });
});
