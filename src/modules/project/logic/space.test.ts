/** Where a card in space lands: the projection, its way back, and which clips count as in space. */
import { expect, it } from "vitest";
import { IDENTITY_TRANSFORM } from "../project.geometry";
import type { ClipSpace } from "../project.space.types";
import type { Clip, ClipTransform, EdgeBlock, ProjectFormat, Vec2 } from "../project.types";
import { flatPoint, IDENTITY_SPACE, isInSpace, spacePlace, through } from "./space";

const format: ProjectFormat = { width: 1000, height: 1000, fps: 30 };

const placeOf = (space: Partial<ClipSpace>, transform: Partial<ClipTransform> = {}) =>
  spacePlace(format, { ...IDENTITY_SPACE, ...space }, { ...IDENTITY_TRANSFORM, ...transform })!;
const at = (space: Partial<ClipSpace>, point: Vec2, transform: Partial<ClipTransform> = {}) =>
  through(placeOf(space, transform).toScreen, point);

function expectPoint(actual: Vec2 | null, expected: Vec2) {
  expect(actual!.x).toBeCloseTo(expected.x, 2);
  expect(actual!.y).toBeCloseTo(expected.y, 2);
}

it("is nothing for a flat clip", () => {
  expect(spacePlace(format, IDENTITY_SPACE, IDENTITY_TRANSFORM)).toBeUndefined();
});

it("brings the right edge closer with turn and takes the top away with tilt", () => {
  expectPoint(at({ turn: 60 }, { x: 1000, y: 500 }), { x: 865.074, y: 500 });
  expectPoint(at({ turn: 60 }, { x: 0, y: 500 }), { x: 309.916, y: 500 });
  expectPoint(at({ tilt: 60 }, { x: 500, y: 0 }), { x: 500, y: 309.916 });
});

it("goes about the pivot, with depth", () => {
  const pivot = { x: 200, y: -100 };
  const space = { turn: 30, tilt: 20, depth: 200 };
  expectPoint(at(space, { x: 700, y: 400 }, pivot), { x: 674.583, y: 412.709 });
  expectPoint(at(space, { x: 900, y: 600 }, pivot), { x: 829.234, y: 585.404 });
});

it("gives back the point it was given", () => {
  let seed = 1;
  /** Park-Miller: the same points every run. */
  const random = (from: number, to: number) => {
    seed = (seed * 48_271) % 2_147_483_647;
    return from + (seed / 2_147_483_647) * (to - from);
  };
  let checked = 0;
  for (let i = 0; i < 500; i++) {
    const place = placeOf(
      { turn: random(-180, 180), tilt: random(-180, 180), depth: random(-1000, 1000) },
      { x: random(-400, 400), y: random(-400, 400) },
    );
    const point = { x: random(-500, 1500), y: random(-500, 1500) };
    const shown = through(place.toScreen, point);
    // Behind the viewer: there is no screen point to come back from.
    if (!shown) continue;
    const back = flatPoint(place, shown)!;
    expect(Math.hypot(back.x - point.x, back.y - point.y)).toBeLessThan(1e-6);
    checked++;
  }
  expect(checked).toBeGreaterThan(400);
});

it("is null behind the viewer, and has no way back from its edge", () => {
  expect(at({ depth: -1400 }, { x: 500, y: 500 })).toBeNull();
  expect(placeOf({ turn: 90 }).toFlat).toBeNull();
});

it("has a way back at 90 degrees when the pivot is off to a side", () => {
  const place = placeOf({ turn: 90 }, { x: 300 });
  const point = { x: 900, y: 600 };
  expectPoint(flatPoint(place, through(place.toScreen, point)!), point);
});

it("has no flat point past the card's horizon", () => {
  const place = placeOf({ turn: 60 });
  // The far side runs out at x = -293.
  expect(flatPoint(place, { x: -200, y: 500 })).not.toBeNull();
  expect(flatPoint(place, { x: -400, y: 500 })).toBeNull();
});

const clip = (more: Partial<Clip>): Clip => ({
  id: "a",
  trackId: "v1",
  kind: "text",
  start: 0,
  sourceIn: 0,
  duration: 1_000_000,
  props: {},
  ...more,
});
const keys = (path: string, shared?: true): Partial<Clip> => ({
  animation: { [path]: { blend: "number", shared, keys: [{ id: "k", t: 0, value: 1 }] } },
});
const turningIn: EdgeBlock = {
  preset: "test",
  duration: 500_000,
  delay: 0,
  options: {},
  ease: { kind: "linear" },
  channels: [{ field: "turn", away: 90 }],
};

it("is in space at any time by its values, its keys or its motion", () => {
  expect(isInSpace(clip({ space: { turn: 1, tilt: 0, depth: 0 } }))).toBe(true);
  expect(isInSpace(clip(keys("space.turn", true)))).toBe(true);
  expect(isInSpace(clip({ motion: { in: turningIn } }))).toBe(true);
  expect(isInSpace(clip({}))).toBe(false);
  expect(isInSpace(clip(keys("transform.x", true)))).toBe(false);
  expect(isInSpace(clip(keys("space.turn")))).toBe(false);
});
