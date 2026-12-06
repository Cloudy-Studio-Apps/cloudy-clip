import type { Vec2 } from "@/modules/project";

const gap = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

/** `n` points spread evenly by arc length along the closed `polygon`, from its first point. */
function evenly(polygon: readonly Vec2[], n: number): Vec2[] {
  const sides = polygon.map((p, i) => gap(p, polygon[(i + 1) % polygon.length]!));
  const total = sides.reduce((a, b) => a + b, 0);
  const out: Vec2[] = [];
  let side = 0;
  let before = 0;
  for (let k = 0; k < n; k++) {
    const at = (total * k) / n;
    while (side < sides.length - 1 && before + sides[side]! < at) before += sides[side++]!;
    const from = polygon[side]!;
    const to = polygon[(side + 1) % polygon.length]!;
    const t = sides[side]! > 0 ? (at - before) / sides[side]! : 0;
    out.push({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t });
  }
  return out;
}

/**
 * `n` points by arc length along a closed polygon. With the `previous` frame's points, the start
 * and the direction are the ones that put each point nearest its old place (least summed
 * distance), so a point follows the same part of the edge from frame to frame.
 */
export function resample(polygon: Vec2[], n: number, previous: Vec2[] | null): Vec2[] {
  if (polygon.length === 0) return [];
  const forward = evenly(polygon, n);
  if (!previous || previous.length !== n) return forward;
  let best = forward;
  let bestCost = Infinity;
  for (const ring of [forward, [...forward].reverse()]) {
    for (let shift = 0; shift < n; shift++) {
      let cost = 0;
      for (let i = 0; i < n && cost < bestCost; i++) {
        cost += gap(ring[(i + shift) % n]!, previous[i]!);
      }
      if (cost < bestCost) {
        bestCost = cost;
        best = ring.map((_, i) => ring[(i + shift) % n]!);
      }
    }
  }
  return best;
}
