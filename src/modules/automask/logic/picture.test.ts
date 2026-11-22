import { describe, expect, it } from "vitest";
import { IDENTITY_TRANSFORM } from "@/modules/project";
import { toSourcePoint } from "./picture";

const format = { width: 1920, height: 1080, fps: 30 };
const source = { width: 1920, height: 1080 };
const layer = (transform = {}) => ({
  source,
  fit: "contain" as const,
  transform: { ...IDENTITY_TRANSFORM, ...transform },
});

describe("toSourcePoint", () => {
  it("maps the picture center to 0.5,0.5", () => {
    const p = toSourcePoint(format, layer(), { x: 960, y: 540 });
    expect(p?.x).toBeCloseTo(0.5);
    expect(p?.y).toBeCloseTo(0.5);
  });

  it("a horizontally flipped clip mirrors x", () => {
    const p = toSourcePoint(format, layer({ scaleX: -1 }), { x: 480, y: 540 });
    expect(p?.x).toBeGreaterThan(0.5);
    expect(p?.x).toBeCloseTo(0.75);
  });

  it("a scaled and moved clip still lands on the same source spot", () => {
    // Source spot (0.75, 0.25) is (+480, -270) from the center; doubled and moved by (100, 50).
    const p = toSourcePoint(format, layer({ scale: 2, x: 100, y: 50 }), { x: 2020, y: 50 });
    expect(p?.x).toBeCloseTo(0.75);
    expect(p?.y).toBeCloseTo(0.25);
  });

  it("off the picture is outside 0..1", () => {
    const p = toSourcePoint(format, layer({ scale: 0.5 }), { x: 0, y: 0 });
    expect(p!.x).toBeLessThan(0);
    expect(p!.y).toBeLessThan(0);
  });

  it("is null when the transform can't be inverted", () => {
    expect(toSourcePoint(format, layer({ scale: 0 }), { x: 1, y: 1 })).toBeNull();
  });
});
