/** The key tracks of a mask's shape: their paths and times, reading them at a time and making them. */
import { createId, isPlainObject, type Micros } from "@/core";
import {
  firstEase,
  isShapeTrack,
  isUnder,
  sharedMotion,
  trackValue,
  writeKey,
  type Clip,
  type ClipMask,
  type KeyReach,
  type KeyTrack,
  type KeyValue,
  type MaskId,
  type MaskShape,
  type PathPoint,
  type PointId,
} from "@/modules/project";
import type { ShapeFrame, ShapeMoments } from "../mask.types";

/** The six numbers of a path point, in the order they are keyed. */
export const POINT_COORDS = ["x", "y", "inX", "inY", "outX", "outY"] as const;

/** The key path of a path mask's whole shape. */
export const shapePath = (maskId: MaskId) => `masks.${maskId}.shape.points`;

/** The key path of a point's coordinate. */
export const pointPath = (maskId: MaskId, pointId: PointId, coord: string) =>
  `${shapePath(maskId)}.${pointId}.${coord}`;

/**
 * What the Path row's diamond keys: the whole shape, or each point's tracks on a mask keyed whole
 * that way (an older project: every coordinate has one, and there is no shape track).
 */
export function diamondPaths(
  animation: Clip["animation"],
  maskId: MaskId,
  pointOrder: readonly PointId[],
): string[] {
  const points = pointOrder.flatMap((pid) => POINT_COORDS.map((c) => pointPath(maskId, pid, c)));
  const perPoint = !shapeTrackOf(animation, maskId) && points.every((path) => animation?.[path]);
  return perPoint ? points : [shapePath(maskId)];
}

/** A track of whole shapes, one key per frame, linear between them unless a frame has an ease. */
export function shapeTrack(frames: readonly ShapeFrame[]): KeyTrack {
  const keys = frames.map(({ t, points, ease }) => ({
    id: createId("key"),
    t,
    value: points as unknown as KeyValue,
    ...(ease && { ease }),
  }));
  return { shared: true, blend: "mix", keys };
}

/** The track of a path mask's whole shape, when it has one. */
export function shapeTrackOf(animation: Clip["animation"], maskId: MaskId): KeyTrack | undefined {
  const track = animation?.[shapePath(maskId)];
  return track?.keys.length && isShapeTrack(shapePath(maskId), track) ? track : undefined;
}

/** Sorted, distinct key times of the tracks whose path passes `test`. */
function keyTimes(animation: Clip["animation"], test: (path: string) => boolean): Micros[] {
  const times = Object.entries(animation ?? {}).flatMap(([path, track]) =>
    test(path) ? track.keys.map((key) => key.t) : [],
  );
  return [...new Set(times)].sort((a, b) => a - b);
}

/** Content times of every key of a path mask's shape: whole, of its points and of `shape.scale`. */
export const pathKeyTimes = (animation: Clip["animation"], maskId: MaskId) =>
  keyTimes(
    animation,
    (path) => isUnder(path, shapePath(maskId)) || path === `masks.${maskId}.shape.scale`,
  );

/** Content times of every key of a mask's shape (`masks.<id>.shape.*`). */
export const shapeKeyTimes = (animation: Clip["animation"], maskId: MaskId) =>
  keyTimes(animation, (path) => path.startsWith(`masks.${maskId}.shape.`));

/** A value at content time `t`: its track's, or `stored` when it has none. */
function valueAt(animation: Clip["animation"], path: string, t: Micros, stored: number): number {
  const track = animation?.[path];
  return track && track.keys.length > 0 ? Number(trackValue(track, t)) : stored;
}

/**
 * Every point in `stored` at content time `t`: the whole shape's track over it (or `whole`, one of
 * its keys), then a point's own tracks.
 */
export function pointsAt(
  animation: Clip["animation"],
  maskId: MaskId,
  stored: Record<PointId, PathPoint>,
  t: Micros,
  whole?: KeyValue,
): Record<PointId, PathPoint> {
  const track = shapeTrackOf(animation, maskId);
  const shape = whole ?? (track && trackValue(track, t));
  return Object.fromEntries(
    Object.entries(stored).map(([pid, kept]) => {
      const keyed = isPlainObject(shape) ? shape[pid] : undefined;
      const point = { ...kept, ...(isPlainObject(keyed) && keyed) };
      if (!animation) return [pid, point];
      for (const c of POINT_COORDS) {
        point[c] = valueAt(animation, pointPath(maskId, pid, c), t, point[c]);
      }
      return [pid, point];
    }),
  );
}

/** The tracks at `paths` with only their key `i`, so each reads as that key whatever the time. */
export const onlyKey = (
  animation: Record<string, KeyTrack>,
  paths: readonly string[],
  i: number,
) => ({
  ...animation,
  ...Object.fromEntries(
    paths.map((path) => [path, { ...animation[path]!, keys: [animation[path]!.keys[i]!] }]),
  ),
});

/**
 * When to key a whole shape made from the tracks at `paths`: at their own keys, with their curves
 * and repeats, when they move alike (any fixed mix of them is then exact at every moment), else at
 * every one of `times`, linear.
 */
export function shapeMoments(
  animation: Record<string, KeyTrack>,
  paths: readonly string[],
  times: readonly Micros[],
): ShapeMoments {
  const motion = sharedMotion(paths.map((path) => animation[path]!));
  if (!motion) return { moments: times.map((t) => ({ t, tracks: animation })), repeats: {} };
  const { keys, ...repeats } = motion;
  return {
    moments: keys.map((key, i) => ({ ...key, tracks: onlyKey(animation, paths, i) })),
    repeats,
  };
}

/** A preset mask's shape at content time `t`. */
export function shapeAt(animation: Clip["animation"], mask: ClipMask, t: Micros): MaskShape {
  const shape: Record<string, unknown> = { ...mask.shape };
  for (const [k, v] of Object.entries(shape)) {
    if (typeof v === "number") shape[k] = valueAt(animation, `masks.${mask.id}.shape.${k}`, t, v);
  }
  return shape as MaskShape;
}

/** Writes a key of `value` at content time `t` on `path` in `animation`, making the track if needed: it starts eased. */
export function keyInto(
  animation: Record<string, KeyTrack>,
  path: string,
  t: Micros,
  value: number,
  reach: KeyReach,
): void {
  const track: KeyTrack = animation[path] ?? { shared: true, blend: "number", keys: [] };
  animation[path] = writeKey(track, t, value, reach, firstEase(track));
}
