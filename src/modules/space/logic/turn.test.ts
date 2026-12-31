/** A drag of the turn handle, also on an angle already past a half turn. */
import { expect, it } from "vitest";
import { IDENTITY_SPACE } from "@/modules/project";
import { turnBy } from "./turn";

const turned = (turn: number, dx: number) => turnBy({ ...IDENTITY_SPACE, turn }, dx, 0, false).turn;

it("goes on from a keyed angle past a half turn, within the farthest one", () => {
  expect(turned(540, -2)).toBe(541);
  expect(turned(170, -30)).toBe(185);
  // 3650 is past the 3600 a key takes: a whole turn back, so it looks the same.
  expect(turned(3500, -300)).toBe(3290);
});

it("lowers turn to the right and tilt downwards", () => {
  expect(turnBy(IDENTITY_SPACE, 10, 10, false)).toMatchObject({ turn: -5, tilt: -5 });
});
