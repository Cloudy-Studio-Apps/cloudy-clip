import { expect, it } from "vitest";
import type { ClipFollow, PathRepeat } from "../project.types";
import { NO_FOLLOW } from "./follow";
import { placeOf, progressAt } from "./laps";

const loop = (repeat: PathRepeat, laps: number): ClipFollow => ({ ...NO_FOLLOW, repeat, laps });

it("a loop starts over at each lap and ends at the end", () => {
  const f = loop("loop", 3);
  expect(placeOf(f, 0.5)).toBeCloseTo(0.5); // the middle of lap 2
  expect(placeOf(f, 1 / 3)).toBeCloseTo(0);
  expect(placeOf(f, 1)).toBe(1);
});

it("back and forth ends where its last lap goes", () => {
  expect(placeOf(loop("pingpong", 2), 0.5)).toBeCloseTo(1);
  expect(placeOf(loop("pingpong", 2), 1)).toBe(0);
  expect(placeOf(loop("pingpong", 3), 1)).toBe(1);
});

it("passes the end by the same share, however many laps", () => {
  expect(placeOf(loop("loop", 3), 1.03)).toBeCloseTo(1.03);
  expect(placeOf(loop("pingpong", 2), 1.03)).toBeCloseTo(-0.03);
});

it("a place in a lap reads back", () => {
  for (const repeat of ["loop", "pingpong"] as const) {
    const f = loop(repeat, 3);
    for (const lap of [0, 1, 2]) {
      // The ends too: one lap's end is the next one's start.
      for (const place of [0, 0.3, 1]) {
        expect(placeOf(f, progressAt(f, lap, place))).toBeCloseTo(place);
      }
    }
  }
});
