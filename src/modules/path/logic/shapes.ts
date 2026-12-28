import { clamp } from "@/core";
import {
  projectConfig,
  segmentAt,
  segmentCount,
  warpPoints,
  type PathPoint,
  type ProjectFormat,
  type Vec2,
} from "@/modules/project";
import { pathConfig } from "../path.config";
import type { PathShape, ShapeId } from "../path.types";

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
  const still = { anchor: { x: 0, y: 0 }, scaleX: 1, scaleY: 1, rotation: 0 };
  const placed = warpPoints(points, {
    ...still,
    scaleX: scale,
    scaleY: scale,
    dx: center.x,
    dy: center.y,
  });
  const steps = projectConfig.path.lengthSteps;
  const line = Array.from({ length: segmentCount(placed, closed) * steps + 1 }, (_, i) => {
    const segment = Math.min(Math.floor(i / steps), segmentCount(placed, closed) - 1);
    return segmentAt(placed, segment, i / steps - segment);
  });
  const xs = line.map(({ x }) => x);
  const ys = line.map(({ y }) => y);
  return warpPoints(placed, {
    ...still,
    dx: intoFrame(Math.min(...xs), Math.max(...xs), width / 2),
    dy: intoFrame(Math.min(...ys), Math.max(...ys), height / 2),
  });
}
