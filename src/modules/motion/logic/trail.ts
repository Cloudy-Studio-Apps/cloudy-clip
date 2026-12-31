/** A part of a clip as the canvas shows it: its steps, and the directions its far end can be turned to. */
import { clamp, lerp } from "@/core";
import {
  clipPlacement,
  clipTransform,
  formatOf,
  IDENTITY_SPACE,
  motionSpans,
  placedClip,
  type Clip,
  type ClipMotion,
  type MotionField,
  type PlacedLive,
  type ProjectFormat,
  type ProjectState,
  type Vec2,
} from "@/modules/project";
import type { DragEdge } from "@/modules/timeline";
import { motionConfig } from "../motion.config";
import type { Trail, Way } from "../motion.marks.types";
import type { Block, MotionPresetDefinition, MotionPresets, TakenPicture } from "../motion.types";
import { EDGES } from "./marks";

const { trail, directionControl } = motionConfig;

/** How much of the way from `rest` to `far` stays inside the frame. */
function shareInside(rest: Vec2, far: Vec2, { width, height }: ProjectFormat): number {
  const margin = trail.margin * Math.min(width, height);
  const along = (from: number, to: number, size: number) => {
    const edge = clamp(to, margin, size - margin);
    // An axis it doesn't move on (by a pixel) shortens nothing, even past the margin.
    return edge === to || Math.round(to - from) === 0 ? 1 : (edge - from) / (to - from);
  };
  const share = Math.min(along(rest.x, far.x, width), along(rest.y, far.y, height));
  // One that rests past the margin and goes farther out has none of its way inside.
  return clamp(share, 0, 1);
}

/**
 * Where a clip's In or Out has it, evenly along the way (without the part's curve and the Loop), as far
 * as the dot goes. It is about the place where the part rests, so keys and a path that move the clip meanwhile
 * don't bend the way. Undefined without the part. `live` is an unsaved edit of the clip.
 */
export function trailOf(
  state: ProjectState,
  clip: Clip,
  edge: DragEdge,
  { source, fit }: Pick<TakenPicture, "source" | "fit">,
  live?: PlacedLive,
): Trail | undefined {
  const motion = live?.motion ?? clip.motion;
  const block = motion?.[edge];
  if (!block) return undefined;
  const even: ClipMotion = { ...motion, [edge]: { ...block, ease: { kind: "linear" } } };
  delete even.loop;
  const { from, to } = motionSpans({ ...clip, motion: even })[edge]!;
  const format = formatOf(state, clip);
  const timeAt = (away: number) =>
    clip.start + Math.round(lerp(from, to, EDGES[edge].there(1 - away)));
  const { transform } = placedClip(state, clip, timeAt(0), { ...live, motion: {} });
  const still: Clip = { ...clip, transform };
  delete still.animation;
  delete still.follow;
  const placeAt = (away: number) => {
    const placed = placedClip(state, still, timeAt(away), { motion: even });
    return clipPlacement(format, source, clipTransform(placed), fit);
  };
  const middle = (away: number): Vec2 => {
    const { cx, cy } = placeAt(away);
    return { x: cx, y: cy };
  };
  const [rest, end] = [middle(0), middle(1)];
  const inside = shareInside(rest, end, format);
  return {
    steps: trail.steps.map(({ away, opacity }) => ({ place: placeAt(away * inside), opacity })),
    rest,
    far: { x: lerp(rest.x, end.x, inside), y: lerp(rest.y, end.y, inside) },
  };
}

/** Whether a part moves, grows or turns the clip in the frame; one that only fades or turns in space has no steps to show. */
export const leavesTrail = ({ channels }: Block) =>
  channels.some(({ field }) => field !== "opacity" && !(field in IDENTITY_SPACE));

/** The option of a preset that says where a clip comes from or goes to, by its control; undefined without one. */
export function directionOption({ properties }: MotionPresetDefinition): string | undefined {
  return Object.keys(properties).find((path) => properties[path]!.control === directionControl);
}

/** Where each direction of a preset takes the clip, from the values it would store. */
export function waysOf(
  presets: MotionPresets,
  state: ProjectState,
  clip: Clip,
  edge: DragEdge,
): Way[] {
  const preset = presets.find(clip.motion?.[edge]?.preset ?? "");
  const option = preset && directionOption(preset);
  if (!option) return [];
  const { width, height } = formatOf(state, clip);
  return (preset.properties[option]!.values ?? []).map((id) => {
    const change = { part: edge, options: { [option]: id } };
    const channels = presets.changed(state, clip, change)?.[edge]?.channels ?? [];
    const far = (field: MotionField) =>
      channels.reduce((sum, one) => (one.field === field ? sum + one.away : sum), 0);
    return { id, x: far("x") * width, y: far("y") * height };
  });
}

/** The way that points most toward `to` (from the clip at rest); undefined without any or right on the clip. */
export function nearestWay(ways: readonly Way[], to: Vec2): string | undefined {
  const toward = ({ x, y }: Way) => (x * to.x + y * to.y) / Math.hypot(x, y);
  const pointing = ways.filter(({ x, y }) => x !== 0 || y !== 0);
  if (pointing.length === 0 || (to.x === 0 && to.y === 0)) return undefined;
  return pointing.reduce((best, way) => (toward(way) > toward(best) ? way : best)).id;
}
