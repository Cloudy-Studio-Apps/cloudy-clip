import { describe, expect, it } from "vitest";
import type { Outline } from "../automask.types";
import { pathFrames } from "./outline";
import { thinKeys } from "./thin";

/** An ellipse that moves 3 px a frame and turns a little, as a traced outline (0..1 of a 1000 px picture). */
const outlines = (frames: number): Outline[] =>
  Array.from({ length: frames }, (_, k) => {
    const turn = k * 0.01;
    const points = Array.from({ length: 180 }, (_, i): [number, number] => {
      const a = ((i + k * 7.3) / 180) * 2 * Math.PI; // the trace starts somewhere else each frame
      const [x, y] = [0.15 * Math.cos(a), 0.08 * Math.sin(a)];
      return [
        0.4 + k * 0.003 + x * Math.cos(turn) - y * Math.sin(turn),
        0.5 + x * Math.sin(turn) + y * Math.cos(turn),
      ];
    });
    return { atUs: k * 40_000, points, pieces: 1, holes: 0 };
  });

describe("thinKeys", () => {
  it("keeps far fewer keys than frames for a steadily moving shape", () => {
    const frames = pathFrames(outlines(30), 24, { width: 1000, height: 1000 }, (t) => t);
    expect(frames).toHaveLength(30);
    expect(thinKeys(frames, 1.5).length).toBeLessThan(10);
  });
});
