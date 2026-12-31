/** A drag as a move of a card: what was grabbed stays under the pointer. */
import { expect, it } from "vitest";
import {
  flatPoint,
  IDENTITY_TRANSFORM,
  spacePlace,
  through,
  type ProjectFormat,
} from "@/modules/project";
import { slideDelta } from "./slide";

const format: ProjectFormat = { width: 1000, height: 1000, fps: 30 };
const from = { x: 620, y: 430 };
const to = { x: 700, y: 520 };

it("keeps what was grabbed under the pointer on a turned card far away", () => {
  const space = { turn: 50, tilt: 20, depth: 300 };
  const start = { ...IDENTITY_TRANSFORM, x: 40, y: -30 };
  const place = spacePlace(format, space, start)!;
  const held = flatPoint(place, from)!;
  const by = slideDelta(format, place, from, to);
  const moved = spacePlace(format, space, { ...start, x: start.x + by.x, y: start.y + by.y })!;
  const shown = through(moved.toScreen, { x: held.x + by.x, y: held.y + by.y })!;
  expect(Math.hypot(shown.x - to.x, shown.y - to.y)).toBeLessThan(0.01);
});

it("is the pointer's own way on a flat clip", () => {
  expect(slideDelta(format, undefined, from, to)).toEqual({ x: 80, y: 90 });
});
