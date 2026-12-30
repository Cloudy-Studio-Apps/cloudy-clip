// How the values of a curve sit on the graph: the range it shows, and the zoom over it.
import { clamp } from "@/core";
import { bends } from "@/modules/project";
import { keyframeConfig } from "../keyframe.config";
import type {
  CurveSource,
  GraphView,
  ShownCurve,
  ValueScale,
  ValueZoom,
} from "../keyframe.graph.types";
import type { KeySide } from "../keyframe.types";
import { KNOB_REACH } from "./grips";
import { graphNumber } from "./progress";
import { spanEnd } from "./range";
import { momentsIn } from "./runs";
import { stepOf } from "./value";

/** Every value of a curve in view. */
export const FIT: ValueZoom = { factor: 1, offset: 0 };

export const isFit = ({ factor, offset }: ValueZoom) =>
  factor === FIT.factor && offset === FIT.offset;

/**
 * What a curve that never changes shows around its height: some steps of its field, inside the field's
 * range where a height is a value.
 */
function flatRange(
  { field }: CurveSource,
  { dragsValue }: GraphView,
  value: number,
): { low: number; high: number } {
  const { flatKeys, flatSteps } = keyframeConfig.graph;
  if (field.blend !== "number") return { low: value - flatKeys / 2, high: value + flatKeys / 2 };
  const { min = -Infinity, max = Infinity } = field;
  const size = Math.min(flatSteps * stepOf(field), max - min);
  const low = dragsValue ? clamp(value - size / 2, min, max - size) : value - size / 2;
  return { low, high: low + size };
}

/**
 * The heights a curve needs shown in a view: what it covers, sampled over the owner's span (to its last key
 * when it has no end) and in each part that bends, so an overshoot or a peak fits; its keys, however tall
 * a speed is there; and its handles, up to `handleRoom` past that.
 */
function shownRange(source: CurveSource, view: GraphView): { low: number; high: number } {
  const { track, owner } = source;
  const { keys } = track;
  const { rangeSamples, segmentSamples, flatRange: flat, handleRoom } = keyframeConfig.graph;
  let low = Infinity;
  let high = -Infinity;
  const take = (n: number) => {
    low = Math.min(low, n);
    high = Math.max(high, n);
  };
  const { start } = owner;
  const end = spanEnd(owner);
  const times = keys.map(({ t }) => owner.toTimeline(t));
  const takeRuns = (from: number, to: number, samples: number, moments?: readonly number[]) => {
    if (to < from) return;
    const runs = view.runs(source, from, to, (to - from) / samples, moments);
    for (const run of runs) for (const { v } of run) take(v);
  };
  if (view.zero) take(0);
  takeRuns(start, end, rangeSamples);
  const bent = [...keys.slice(0, -1).keys()].filter((i) => bends(keys[i]!));
  const moments = bent.length > 0 ? momentsIn(source, times[0]!, times.at(-1)!) : [];
  for (const i of bent) {
    takeRuns(Math.max(start, times[i]!), Math.min(end, times[i + 1]!), segmentSamples, moments);
  }
  const isInside = times.map((time) => time >= start && time <= end);
  for (const i of keys.keys()) if (isInside[i]) view.heights(source, i).forEach(take);
  if (!Number.isFinite(low)) take(0);
  if (high - low < flat) ({ low, high } = flatRange(source, view, (low + high) / 2));

  const room = (high - low) * handleRoom;
  const least = low - room;
  const most = high + room;
  const takeHandle = (i: number, side: KeySide) => {
    const at = isInside[i] && view.side(source, i, side);
    if (at && at.handles) take(clamp(view.handleAt(at, graphNumber(track, i)), least, most));
  };
  for (const i of bent) {
    takeHandle(i, "out");
    takeHandle(i + 1, "in");
  }
  return { low, high };
}

/** The range each source was last asked for; a source is never changed in place. */
const ranges = new WeakMap<CurveSource, { view: GraphView; low: number; high: number }>();

/** `shownRange`, worked out once while the curve stays as it is: a scroll or a zoom draws it many times. */
function rangeOf(source: CurveSource, view: GraphView) {
  const known = ranges.get(source);
  if (known?.view === view) return known;
  const range = { view, ...shownRange(source, view) };
  ranges.set(source, range);
  return range;
}

/**
 * Where the plane, the graph between its paddings, has its bottom, and how tall it is, in px. Over it is
 * room for the buttons in the corner and for how far a handle takes a press, so at Fit they cover none.
 */
function planeOf(height: number): { floor: number; tall: number } {
  const { barHeight, bottom } = keyframeConfig.graph;
  const top = barHeight + KNOB_REACH;
  return { floor: height - bottom, tall: Math.max(1, height - top - bottom) };
}

/** How a curve's heights sit in a graph `height` px tall: all it needs shown on the plane, then the zoom. */
function valueScale(
  source: CurveSource,
  height: number,
  view: GraphView,
  { factor, offset }: ValueZoom,
): ValueScale {
  const { low, high } = rangeOf(source, view);
  const { floor, tall } = planeOf(height);
  const toY = (value: number) => floor - (((value - low) / (high - low)) * factor + offset) * tall;
  const toValue = (y: number) => low + (((floor - y) / tall - offset) / factor) * (high - low);
  return { toY, toValue, low: toValue(height), high: toValue(0) };
}

/** The zoom `by` times closer in a graph this tall, inside `graph.zoom`; the value at `y` stays there. */
export function zoomedAt(
  { factor, offset }: ValueZoom,
  y: number,
  by: number,
  height: number,
): ValueZoom {
  const { least, most } = keyframeConfig.graph.zoom;
  const next = clamp(factor * by, least, most);
  const { floor, tall } = planeOf(height);
  const at = (floor - y) / tall;
  return { factor: next, offset: at - (at - offset) * (next / factor) };
}

/** The zoom with the values `dy` px further down in a graph this tall. */
export const zoomMoved = (zoom: ValueZoom, dy: number, height: number): ValueZoom => ({
  ...zoom,
  offset: zoom.offset - dy / planeOf(height).tall,
});

/**
 * The sources as a view shows them, with their scales for a graph of this height. `frozen` keeps the
 * scales a drag began with.
 */
export function withScales(
  sources: readonly CurveSource[],
  height: number,
  view: GraphView,
  zoom: ValueZoom,
  frozen?: ReadonlyMap<string, ValueScale>,
): ShownCurve[] {
  return sources.map((source) => ({
    ...source,
    view,
    scale: frozen?.get(source.id) ?? valueScale(source, height, view, zoom),
  }));
}
