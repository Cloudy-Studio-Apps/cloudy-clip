import { clamp } from "@/core";
import type { Micros } from "@/core";
import {
  animatedClip,
  clipTransform,
  followedClip,
  KEY_PATHS,
  warpPoints,
  type Clip,
  type PathPoint,
  type ProjectFormat,
  type ProjectState,
  type Vec2,
} from "@/modules/project";
import { pathConfig } from "../path.config";
import type { PathShape, ShapeId } from "../path.types";
import { lineBounds, STILL } from "./box";

const { shapes } = pathConfig;

/** The points of a shape as the config writes them. Taken from 0, so a flat handle isn't -0. */
const pointsOf = (id: ShapeId): PathPoint[] =>
  (shapes[id] as readonly (readonly number[])[]).map(
    ([x = 0, y = 0, inX = 0, inY = 0, outX = 0 - inX, outY = 0 - inY]) => ({
      x,
      y,
      inX,
      inY,
      outX,
      outY,
    }),
  );

/** The shapes a path can start from, in the order they are offered. */
export const PATH_SHAPES: readonly PathShape[] = [
  { id: "line", label: "Line", closed: false, points: pointsOf("line") },
  { id: "arc", label: "Arc", closed: false, points: pointsOf("arc") },
  { id: "circle", label: "Circle", closed: true, points: pointsOf("circle") },
  { id: "wave", label: "Wave", closed: false, points: pointsOf("wave") },
  { id: "loop", label: "Loop", closed: false, points: pointsOf("loop") },
];

/** The least a line from `min` to `max` moves to be between -`half` and `half`. */
const intoFrame = (min: number, max: number, half: number) => clamp(0, -half - min, half - max);

/** A shape for a frame of this size, around `center`, moved by the least that keeps its line in the frame. */
export function shapeIn(format: ProjectFormat, id: ShapeId, center: Vec2): PathPoint[] {
  const { points, closed } = PATH_SHAPES.find((shape) => shape.id === id)!;
  const { width, height } = format;
  const scale = Math.min(width, height) / shapes.width;
  const placed = warpPoints(points, {
    ...STILL,
    scaleX: scale,
    scaleY: scale,
    dx: center.x,
    dy: center.y,
  });
  const { left, right, top, bottom } = lineBounds(placed, closed);
  return warpPoints(placed, {
    ...STILL,
    dx: intoFrame(left, right, width / 2),
    dy: intoFrame(top, bottom, height / 2),
  });
}

/**
 * Where a shape for a clip goes, so its picture stays put at `time`: where the picture is, less the
 * X/Y its keys hold, which `path.attach` keeps as offsets from the path (the static X/Y it zeroes).
 */
export function shapeCenter(clip: Clip, time: Micros, paths: ProjectState["paths"]): Vec2 {
  const shown = clipTransform(followedClip(clip, time, paths));
  const own = clipTransform(animatedClip(clip, time));
  return {
    x: shown.x - (clip.animation?.[KEY_PATHS.x] ? own.x : 0),
    y: shown.y - (clip.animation?.[KEY_PATHS.y] ? own.y : 0),
  };
}
