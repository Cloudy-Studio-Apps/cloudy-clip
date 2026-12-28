import { describe, expect, it } from "vitest";
import type { MotionPath, PathPoint } from "../project.types";
import { nearestPlace, pathLength, pathPointAt } from "./path";

const corner = (x: number, y: number, extra: Partial<PathPoint> = {}): PathPoint => ({
  x,
  y,
  inX: 0,
  inY: 0,
  outX: 0,
  outY: 0,
  ...extra,
});
const open = (points: PathPoint[], closed = false): MotionPath => ({
  id: "p",
  compositionId: "c1",
  name: "Path 1",
  closed,
  points,
  delay: 0,
});
const line = open([corner(0, 0), corner(100, 0)]);
const arc = open([corner(0, 0, { outY: -100 }), corner(100, 0, { inY: -100 })]);

function distance(path: MotionPath, from: number, to: number): number {
  let total = 0;
  let last = pathPointAt(path, from);
  for (let i = 1; i <= 200; i++) {
    const here = pathPointAt(path, from + ((to - from) * i) / 200);
    total += Math.hypot(here.x - last.x, here.y - last.y);
    last = here;
  }
  return total;
}

describe("pathPointAt", () => {
  it("a straight path is half way at 0.5", () => {
    const at = pathPointAt(line, 0.5);
    expect(at.x).toBeCloseTo(50);
    expect(at.y).toBeCloseTo(0);
    expect(at.angle).toBeCloseTo(0);
    expect(pathLength(line)).toBeCloseTo(100);
  });

  it("speed is even along a curve", () => {
    const first = distance(arc, 0, 0.25);
    const second = distance(arc, 0.25, 0.5);
    expect(Math.abs(first - second) / first).toBeLessThan(0.01);
  });

  it("an open path goes straight on past its ends", () => {
    const after = pathPointAt(line, 1.1);
    expect(after.x).toBeCloseTo(110);
    expect(after.y).toBeCloseTo(0);
    expect(after.angle).toBeCloseTo(0);
    const before = pathPointAt(line, -0.1);
    expect(before.x).toBeCloseTo(-10);
    expect(before.y).toBeCloseTo(0);
    expect(before.angle).toBeCloseTo(0);
    // Two points on one spot give no direction: the next piece does.
    const doubled = open([corner(0, 0), corner(0, 0), corner(0, 100)]);
    expect(pathPointAt(doubled, -0.1).y).toBeCloseTo(-10);
  });

  it("a closed path wraps", () => {
    const triangle = open([corner(0, 0), corner(100, 0), corner(0, 100)], true);
    const a = pathPointAt(triangle, 1.25);
    const b = pathPointAt(triangle, 0.25);
    expect(a.x).toBeCloseTo(b.x);
    expect(a.y).toBeCloseTo(b.y);
    // Its start point is no edge: a place just before it is near one just after.
    expect(nearestPlace(triangle, pathPointAt(triangle, 0.98), 0.02)).toBeCloseTo(0.98);
  });

  it("angle points down a downward segment", () => {
    expect(pathPointAt(open([corner(0, 0), corner(0, 100)]), 0.3).angle).toBeCloseTo(90);
  });
});
