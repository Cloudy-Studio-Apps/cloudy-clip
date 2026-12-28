import { clamp01 } from "@/core";
import type {
  BezierSegment as Segment,
  MotionPath,
  PathLengthTable as LengthTable,
  PathPoint,
  PathSample,
  Vec2 as Vec,
} from "../project.types";
import { projectConfig } from "../project.config";

const tables = new WeakMap<MotionPath, LengthTable>();

function segmentsOf(path: MotionPath): Segment[] {
  const { points } = path;
  const join = (a: PathPoint, b: PathPoint): Segment => [
    { x: a.x, y: a.y },
    { x: a.x + a.outX, y: a.y + a.outY },
    { x: b.x + b.inX, y: b.y + b.inY },
    { x: b.x, y: b.y },
  ];
  const out: Segment[] = [];
  for (let i = 0; i + 1 < points.length; i++) out.push(join(points[i]!, points[i + 1]!));
  if (path.closed && points.length > 1) out.push(join(points[points.length - 1]!, points[0]!));
  return out;
}

function bezier([p0, p1, p2, p3]: Segment, t: number): Vec {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return {
    x: a * p0.x + b * p1.x + c * p2.x + d * p3.x,
    y: a * p0.y + b * p1.y + c * p2.y + d * p3.y,
  };
}

function tableOf(path: MotionPath): LengthTable {
  const cached = tables.get(path);
  if (cached) return cached;
  const segments: Segment[] = [];
  const lengths: number[][] = [];
  const steps = projectConfig.path.lengthSteps;
  let total = 0;
  for (const segment of segmentsOf(path)) {
    const row = [total];
    let last = segment[0];
    for (let i = 1; i <= steps; i++) {
      const here = bezier(segment, i / steps);
      total += Math.hypot(here.x - last.x, here.y - last.y);
      row.push(total);
      last = here;
    }
    // One of no length (two points on one spot) has no direction to give.
    if (total === row[0]) continue;
    segments.push(segment);
    lengths.push(row);
  }
  const table = { segments, lengths, total };
  tables.set(path, table);
  return table;
}

/** The length of a path in output pixels. */
export function pathLength(path: MotionPath): number {
  return tableOf(path).total;
}

/** The segment and its own `t` at a distance along the path. */
function locate(table: LengthTable, distance: number): { segment: Segment; t: number } {
  const { segments, lengths } = table;
  const steps = projectConfig.path.lengthSteps;
  for (let s = 0; s < segments.length; s++) {
    const row = lengths[s]!;
    if (distance > row[steps]! && s < segments.length - 1) continue;
    for (let i = 1; i <= steps; i++) {
      if (distance <= row[i]! || i === steps) {
        const from = row[i - 1]!;
        const span = row[i]! - from;
        const within = span > 0 ? Math.min(1, Math.max(0, (distance - from) / span)) : 0;
        return { segment: segments[s]!, t: (i - 1 + within) / steps };
      }
    }
  }
  return { segment: segments[segments.length - 1]!, t: 1 };
}

/**
 * Where a path is at `progress`, by distance along it (so equal steps cover equal length): its
 * point and its direction. Outside 0..1 an open path goes straight on from its end, by the distance
 * over; a closed one wraps. A path of no length gives its first point, pointing right.
 */
export function pathPointAt(path: MotionPath, progress: number): PathSample {
  const table = tableOf(path);
  const first = path.points[0];
  if (!first || table.total === 0) return { x: first?.x ?? 0, y: first?.y ?? 0, angle: 0 };
  const p = path.closed ? ((progress % 1) + 1) % 1 : clamp01(progress);
  const { segment, t } = locate(table, p * table.total);
  const at = bezier(segment, t);
  // A difference rather than the derivative, which vanishes at a corner with no handles.
  const step = projectConfig.path.tangentStep;
  const ahead = bezier(segment, Math.min(1, t + step));
  const behind = bezier(segment, Math.max(0, t - step));
  const turn = Math.atan2(ahead.y - behind.y, ahead.x - behind.x);
  const over = path.closed ? 0 : (progress - p) * table.total;
  return {
    x: at.x + Math.cos(turn) * over,
    y: at.y + Math.sin(turn) * over,
    angle: (turn * 180) / Math.PI,
  };
}

/**
 * The place on a path (0 to 1) nearest to a point, keeping to the branch around `from`: where the path
 * crosses itself, a place farther along it counts as farther away. A closed path is measured the short
 * way around, over its start point too. A path of no length gives 0.
 */
export function nearestPlace(path: MotionPath, at: Vec, from: number): number {
  const { segments, lengths, total } = tableOf(path);
  const { lengthSteps: steps, stay } = projectConfig.path;
  let best = 0;
  let least = Infinity;
  if (total === 0) return best;
  const apart = (place: number) => {
    const share = Math.abs(place - from);
    return path.closed ? Math.abs(share - Math.round(share)) : share;
  };
  segments.forEach((segment, s) => {
    const row = lengths[s]!;
    let a = segment[0];
    for (let i = 1; i <= steps; i++) {
      const b = bezier(segment, i / steps);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const square = dx * dx + dy * dy;
      const along = square > 0 ? clamp01(((at.x - a.x) * dx + (at.y - a.y) * dy) / square) : 0;
      const place = (row[i - 1]! + along * (row[i]! - row[i - 1]!)) / total;
      const distance = Math.hypot(a.x + along * dx - at.x, a.y + along * dy - at.y);
      const cost = distance + apart(place) * stay * total;
      if (cost < least) {
        least = cost;
        best = place;
      }
      a = b;
    }
  });
  return best;
}
