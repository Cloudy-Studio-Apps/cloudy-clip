// The line of a curve on the plane: its points, its parts between two keys, and how far a press is from one.
import { clamp01, MICROS_PER_SECOND, type Micros } from "@/core";
import { keyMoments, type Vec2 } from "@/modules/project";
import { keyframeConfig } from "../keyframe.config";
import type { CurvePart, ShownCurve } from "../keyframe.graph.types";
import type { GripScene, LineSpot } from "../keyframe.grips.types";
import type { KeySpan } from "../keyframe.types";
import { curveRef, keyPoint } from "./graph";
import { refId } from "./picking";
import { graphValue } from "./progress";
import { ownerEnd } from "./range";
import { sampled } from "./sampling";
import { rowSegments } from "./segments";

/** The timeline times a part of a curve goes from and to, inside its owner. */
function partTimes(
  { owner }: ShownCurve,
  { pxPerSecond, scrollLeft, width }: GripScene,
  { span, left = 0, right = width }: CurvePart,
): KeySpan {
  const perPx = MICROS_PER_SECOND / pxPerSecond;
  const { start, end } = span ?? { start: owner.start, end: ownerEnd(owner) };
  return {
    start: Math.round(Math.max(owner.start, start, (scrollLeft + left) * perPx)),
    end: Math.round(Math.min(ownerEnd(owner), end, (scrollLeft + right) * perPx)),
  };
}

/**
 * The key times between two timeline times. There and back to the timeline can be off by a rounding, so it
 * is one wider on each side.
 */
const keyTimesOf = ({ owner }: ShownCurve, { start, end }: KeySpan) =>
  [owner.toKeyTime(start - 1), owner.toKeyTime(end + 1)] as const;

/** The points of a part of a curve on the plane, in px, one per few of them. */
export function curvePoints(curve: ShownCurve, scene: GripScene, part: CurvePart = {}): Vec2[] {
  const { owner, track, scale } = curve;
  const { pxPerSecond, scrollLeft } = scene;
  const times = partTimes(curve, scene, part);
  const { start: from, end: to } = times;
  if (to <= from) return [];
  const perPx = MICROS_PER_SECOND / pxPerSecond;
  const [first, last] = keyTimesOf(curve, times);
  const moments =
    part.moments?.filter((t) => t >= first && t <= last) ?? keyMoments(track, first, last);
  // A jump is read at the keys' own times, for the same rounding.
  const exact = new Map<Micros, Micros>();
  const cuts = moments.map((key) => {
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
  return spans.map((span) => curvePoints(curve, scene, { span }));
}

/** The parts between two keys of every shown curve, each at its left key. */
export function lineSpots(scene: GripScene): LineSpot[] {
  const { curves, pxPerSecond, scrollLeft } = scene;
  return curves.flatMap((curve) => {
    const moments = keyMoments(curve.track, ...keyTimesOf(curve, partTimes(curve, scene, {})));
    return curve.track.keys.slice(0, -1).map((_key, index) => {
      const refs = [curveRef(curve, index), curveRef(curve, index + 1)] as const;
      const at = keyPoint(curve, index, pxPerSecond, scrollLeft);
      return { ...at, id: `${refId(refs[0])}|line`, refs, curve, index, moments };
    });
  });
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
  { curve, index, moments }: LineSpot,
  x: number,
  y: number,
  scene: GripScene,
): number {
  const { line } = keyframeConfig.graph.slack;
  const points = curvePoints(curve, scene, {
    span: segmentSpan(curve, index),
    // Inside the view, where the moments are.
    left: Math.max(0, x - line),
    right: Math.min(scene.width, x + line),
    moments,
  });
  return points.reduce(
    (least, b, i) => Math.min(least, awayFrom(points[i - 1] ?? b, b, x, y)),
    Infinity,
  );
}
