import { describe, expect, it } from "vitest";
import { MICROS_PER_SECOND } from "@/core";
import type { KeyOwner } from "@/modules/animation";
import type { Keyframe, KeyTrack } from "@/modules/project";
import type { FoundKey } from "../keyframe.types";
import { nudgedBy } from "./moves";

const FPS = 25;
const FRAME = MICROS_PER_SECOND / FPS;

/** Keys of one row at these frames, on a clip of 1 s from 0. */
function keysAt(...frames: number[]): FoundKey[] {
  const same = (time: number) => time;
  const owner = {
    start: 0,
    end: MICROS_PER_SECOND - 1,
    frame: FRAME,
    fps: FPS,
    toKeyTime: same,
    toTimeline: same,
  } as unknown as KeyOwner;
  const keys = frames.map((frame, i) => ({ id: `k${i}`, t: frame * FRAME, value: 0 }) as Keyframe);
  const track = { blend: "number", keys } as unknown as KeyTrack;
  return keys.map((key) => ({
    ref: { ownerId: "c", path: "x", keyId: key.id },
    owner,
    track,
    key,
  }));
}

/** What a held arrow adds up to after so many repeats. */
const held = (keys: readonly FoundKey[], repeats: number, frames: number) =>
  Array.from({ length: repeats }).reduce<number>((delta) => nudgedBy(keys, delta, frames), 0);

describe("nudgedBy", () => {
  it("adds up while held, and stops beside an unselected key and at the clip's edges", () => {
    const [first] = keysAt(5, 10);
    expect(held([first!], 3, 1)).toBe(3 * FRAME);
    expect(held([first!], 30, 1)).toBe(4 * FRAME);
    expect(held([first!], 30, -1)).toBe(-5 * FRAME);
    expect(held(keysAt(5, 10), 30, 1)).toBe(15 * FRAME - 1);
  });
});
