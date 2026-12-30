// The line of a curve on the plane: its points, its parts between two keys, and how far a press is from one.
import { clamp01, MICROS_PER_SECOND, type Micros } from "@/core";
import { keyMoments, type Vec2 } from "@/modules/project";
import { keyframeConfig } from "../keyframe.config";
import type { ShownCurve } from "../keyframe.graph.types";
import type { GripScene, LineSpot } from "../keyframe.grips.types";
import type { KeySpan } from "../keyframe.types";
import { curveRef, keyPoint } from "./graph";
import { refId } from "./picking";
import { graphValue } from "./progress";
import { ownerEnd } from "./range";
import { sampled } from "./sampling";
import { rowSegments } from "./segments";

/**
 * The points of a curve on the plane, in px, one per few of them: inside its owner, inside `span` of the
 * timeline, and from `left` to `right` of the plane.
 */
export function curvePoints(
  { owner, track, scale }: ShownCurve,
  { pxPerSecond, scrollLeft, width }: GripScene,
  span: KeySpan = { start: owner.start, end: ownerEnd(owner) },
  left = 0,
  right = width,
): Vec2[] {
  const perPx = MICROS_PER_SECOND / pxPerSecond;
  const from = Math.round(Math.max(owner.start, span.start, (scrollLeft + left) * perPx));
  const to = Math.round(Math.min(ownerEnd(owner), span.end, (scrollLeft + right) * perPx));
  if (to <= from) return [];
  // A jump is read at the keys' own times: there and back to the timeline can be off by a rounding, so
  // they are also looked for one past each end.
  const exact = new Map<Micros, Micros>();
  const cuts = keyMoments(track, owner.toKeyTime(from - 1), owner.toKeyTime(to + 1)).map((key) => {
    const time = owner.toTimeline(key);
    exact.set(time - 1, key - 1).set(time, key);
    return time;
  });
  const runs = sampled(from, to, keyframeConfig.graph.samplePx * perPx, cuts, (time) =>
    graphValue(track, exact.get(time) ?? owner.toKeyTime(Math.round(time))),
  );
  return runs.flat().map(({ t, v }) => ({ x: t / perPx - scrollLeft, y: scale.toY(v) }));
}

/** The time from the key at `i` to the next one. */
const segmentSpan = ({ owner, track }: ShownCurve, i: number): KeySpan => ({
  start: owner.toTimeline(track.keys[i]!.t),
  end: owner.toTimeline(track.keys[i + 1]!.t),
});

/** The points of the parts of a curve the strip would change; parts that touch are one line. */
export function pickedLines(curve: ShownCurve, scene: GripScene): Vec2[][] {
  const { owner, path, track } = curve;
  const picked = rowSegments({ ownerId: owner.id, path }, track, scene.selection);
  const spans: KeySpan[] = [];
  for (const [i, key] of track.keys.entries()) {
    if (!picked.has(key.id)) continue;
    const span = segmentSpan(curve, i);
    const last = spans.at(-1);
    if (last?.end === span.start) last.end = span.end;
    else spans.push(span);
  }
  return spans.map((span) => curvePoints(curve, scene, span));
}

/** The parts between two keys of every shown curve, each at its left key. */
export function lineSpots({ curves, pxPerSecond, scrollLeft }: GripScene): LineSpot[] {
  return curves.flatMap((curve) =>
    curve.track.keys.slice(0, -1).map((_key, index) => {
      const refs = [curveRef(curve, index), curveRef(curve, index + 1)] as const;
      const at = keyPoint(curve, index, pxPerSecond, scrollLeft);
      return { ...at, id: `${refId(refs[0])}|line`, refs, curve, index };
    }),
  );
}

/** How far a point is from the straight line between two others. */
function awayFrom(a: Vec2, b: Vec2, x: number, y: number): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const square = dx * dx + dy * dy;
  const along = square > 0 ? clamp01(((x - a.x) * dx + (y - a.y) * dy) / square) : 0;
  return Math.hypot(a.x + along * dx - x, a.y + along * dy - y);
}

/** How far a press is from a line as it is drawn, in px; past what a press reaches it is only "far". */
export function lineDistance(
  { curve, index }: LineSpot,
  x: number,
  y: number,
  scene: GripScene,
): number {
  const { line } = keyframeConfig.graph.slack;
  const points = curvePoints(curve, scene, segmentSpan(curve, index), x - line, x + line);
  return points.reduce(
    (least, b, i) => Math.min(least, awayFrom(points[i - 1] ?? b, b, x, y)),
    Infinity,
  );
}
