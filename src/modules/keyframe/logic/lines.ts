// The line of a curve on the plane: its points, its parts between two keys, and how far a press is from one.
import { clamp, clamp01, MICROS_PER_SECOND } from "@/core";
import { cornerOf, type Vec2 } from "@/modules/project";
import { keyframeConfig } from "../keyframe.config";
import type { CurvePart, ShownCurve } from "../keyframe.graph.types";
import type { GripScene, LineSpot } from "../keyframe.grips.types";
import type { KeySpan } from "../keyframe.types";
import { curveRef, keyPoint } from "./graph";
import { refId } from "./picking";
import { ownerEnd } from "./range";
import { momentsIn } from "./runs";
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
 * The points of a part of a curve on the plane, in px, one per few of them. Where it starts on a key that
 * is left at once, the upright from the key is in it.
 */
export function curvePoints(curve: ShownCurve, scene: GripScene, part: CurvePart = {}): Vec2[] {
  const { owner, track, scale, view } = curve;
  const { pxPerSecond, scrollLeft, height } = scene;
  const { start, end } = partTimes(curve, scene, part);
  if (end <= start) return [];
  const { samplePx, farthest } = keyframeConfig.graph;
  const perPx = MICROS_PER_SECOND / pxPerSecond;
  const runs = view.runs(curve, start, end, samplePx * perPx, part.moments);
  const left = track.keys.findIndex(
    ({ t, ease }) => cornerOf(ease) === 0 && owner.toTimeline(t) === start,
  );
  const from = left < 0 ? [] : [{ t: start, v: view.heights(curve, left).at(-1)! }];
  return [...from, ...runs.flat()].map(({ t, v }) => ({
    x: t / perPx - scrollLeft,
    y: clamp(scale.toY(v), -farthest, height + farthest),
  }));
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
    const { start, end } = partTimes(curve, scene, {});
    const moments = momentsIn(curve, start, end);
    return curve.track.keys.slice(0, -1).map((_key, index) => {
      const refs = [curveRef(curve, index), curveRef(curve, index + 1)] as const;
      const height = curve.view.heights(curve, index).at(-1)!;
      const at = keyPoint(curve, index, height, pxPerSecond, scrollLeft);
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
