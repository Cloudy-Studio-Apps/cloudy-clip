// How the values of a curve sit on the graph: the range it shows, and the zoom over it.
import { clamp } from "@/core";
import { segmentHandles } from "@/modules/project";
import { keyframeConfig } from "../keyframe.config";
import type { CurveSource, ShownCurve, ValueScale, ValueZoom } from "../keyframe.graph.types";
import { graphNumber, graphValue } from "./progress";
import { spanEnd } from "./range";
import { changeOf } from "./slopes";
import { stepOf } from "./value";

/** Every value of a curve in view. */
export const FIT: ValueZoom = { factor: 1, offset: 0 };

export const isFit = ({ factor, offset }: ValueZoom) =>
  factor === FIT.factor && offset === FIT.offset;

/** What a curve that never changes shows around its value: some steps of its field, inside the field's range. */
function flatRange({ field }: CurveSource, value: number): { low: number; high: number } {
  if (field.blend !== "number") return { low: value - 0.5, high: value + 0.5 };
  const { min = -Infinity, max = Infinity } = field;
  const size = Math.min(keyframeConfig.graph.flatSteps * stepOf(field), max - min);
  const low = clamp(value - size / 2, min, max - size);
  return { low, high: low + size };
}

/**
 * The values a curve needs shown: what it covers, sampled over the owner's span (to its last key when it
 * has no end) so an overshoot fits, and its handles, up to `handleRoom` past that.
 */
function shownRange(source: CurveSource): { low: number; high: number } {
  const { track, owner } = source;
  const { rangeSamples, flatRange: flat, handleRoom } = keyframeConfig.graph;
  let low = Infinity;
  let high = -Infinity;
  const take = (n: number | undefined) => {
    if (n === undefined) return;
    low = Math.min(low, n);
    high = Math.max(high, n);
  };
  const end = spanEnd(owner);
  for (let i = 0; i <= rangeSamples; i++) {
    const time = owner.start + ((end - owner.start) * i) / rangeSamples;
    take(graphValue(track, owner.toKeyTime(time)));
  }
  const isInside = track.keys.map(({ t }) => {
    const time = owner.toTimeline(t);
    return time >= owner.start && time <= end;
  });
  for (const i of track.keys.keys()) if (isInside[i]) take(graphNumber(track, i));
  if (!Number.isFinite(low)) take(0);
  if (high - low < flat) ({ low, high } = flatRange(source, (low + high) / 2));

  const room = (high - low) * handleRoom;
  const least = low - room;
  const most = high + room;
  for (const [i, { ease }] of track.keys.slice(0, -1).entries()) {
    const handles = segmentHandles(ease, changeOf(track, i));
    if (!handles) continue;
    if (isInside[i]) take(clamp(graphNumber(track, i) + handles.out.v, least, most));
    if (isInside[i + 1]) take(clamp(graphNumber(track, i + 1) + handles.in.v, least, most));
  }
  return { low, high };
}

/** How a curve's values sit in a graph `height` px tall: all it needs shown between its paddings, then the zoom. */
export function valueScale(source: CurveSource, height: number, zoom: ValueZoom): ValueScale {
  const { low, high } = shownRange(source);
  const { top, bottom } = keyframeConfig.graph.padding;
  const { factor, offset } = zoom;
  const plane = Math.max(1, height - top - bottom);
  const toY = (value: number) =>
    (height - bottom - ((value - low) / (high - low)) * plane) * factor + offset;
  const toValue = (y: number) =>
    low + ((height - bottom - (y - offset) / factor) / plane) * (high - low);
  return { toY, toValue, low: toValue(height), high: toValue(0) };
}

/** The zoom `by` times closer, inside `graph.zoom`, with the value at `y` where it is. */
export function zoomedAt({ factor, offset }: ValueZoom, y: number, by: number): ValueZoom {
  const { least, most } = keyframeConfig.graph.zoom;
  const next = clamp(factor * by, least, most);
  return { factor: next, offset: y - (y - offset) * (next / factor) };
}

/** The sources with their scales for a graph of this height. `frozen` keeps the scales a drag began with. */
export function withScales(
  sources: readonly CurveSource[],
  height: number,
  zoom: ValueZoom,
  frozen?: ReadonlyMap<string, ValueScale>,
): ShownCurve[] {
  return sources.map((source) => ({
    ...source,
    scale: frozen?.get(source.id) ?? valueScale(source, height, zoom),
  }));
}
