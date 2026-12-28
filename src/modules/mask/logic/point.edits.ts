/** What an edit of a path mask's points makes of its key tracks. */
import { createId, isPlainObject, type Micros } from "@/core";
import {
  firstEase,
  insertPoint,
  keyNear,
  scaleTrack,
  sharedMotion,
  timeInKeys,
  withKeyAt,
  withoutTracks,
  writeKey,
  type Clip,
  type Keyframe,
  type KeyLoop,
  type KeyReach,
  type KeyTrack,
  type KeyValue,
  type MaskId,
  type PathPoint,
  type PointId,
} from "@/modules/project";
import type { PointChange } from "../mask.types";
import {
  onlyKey,
  pathKeyTimes,
  POINT_COORDS,
  pointPath,
  pointsAt,
  shapeMoments,
  shapePath,
  shapeTrack,
  shapeTrackOf,
} from "./keys";

/**
 * A path mask's tracks with the point `added` on the segment after `order[i]`, `u` of the way along
 * it, every drawn shape kept. A handle's own track is scaled, which is what the cut does to it at
 * every moment. The new point goes in every key of the whole shape. When a point next to it moves on
 * its own, that track is made if missing (`shapeMoments`), what has no keys being as `given`, or
 * else keyed at every time of the path (`withKeyAt`) unless it moves as that point does.
 */
export function withInsertedPoint(
  animation: Record<string, KeyTrack>,
  maskId: MaskId,
  stored: Record<PointId, PathPoint>,
  given: Record<PointId, PathPoint>,
  order: readonly PointId[],
  { i, u, added }: { i: number; u: number; added: PointId },
): Record<string, KeyTrack> {
  const next = { ...animation };
  const before = order[i]!;
  const after = order[(i + 1) % order.length]!;
  const own = [
    ...["x", "y", "outX", "outY"].map((c) => pointPath(maskId, before, c)),
    ...["x", "y", "inX", "inY"].map((c) => pointPath(maskId, after, c)),
  ].filter((path) => animation[path]?.keys.length);
  const pathTimes = () => pathKeyTimes(animation, maskId);
  let track = shapeTrackOf(animation, maskId);
  let drawnAt = (_: number) => animation;
  if (own.length > 0 && !track) {
    const still = Object.fromEntries(order.map((pid) => [pid, { ...given[pid]! }]));
    // The handles facing the new point are given as cut already.
    const { outX, outY } = stored[before]!;
    const { inX, inY } = stored[after]!;
    Object.assign(still[before]!, { outX, outY });
    Object.assign(still[after]!, { inX, inY });
    const { moments, repeats } = shapeMoments(animation, own, pathTimes());
    const frames = moments.map(({ tracks, ...at }) => ({
      ...at,
      points: pointsAt(tracks, maskId, still, at.t),
    }));
    track = { ...shapeTrack(frames), ...repeats };
    drawnAt = (k) => moments[k]!.tracks;
  } else if (own.length > 0 && track) {
    const alike = sharedMotion([track, ...own.map((path) => animation[path]!)]);
    if (alike) drawnAt = (k) => onlyKey(animation, own, k);
    else track = pathTimes().reduce(withKeyAt, track);
  }
  if (track) {
    const ids = [...order.slice(0, i + 1), added, ...order.slice(i + 1)];
    const keys = track.keys.map(({ value, ...key }, k) => {
      const line = (tracks: Clip["animation"], pids: readonly PointId[]) => {
        const kept = Object.fromEntries(pids.map((pid) => [pid, stored[pid]!]));
        const points = pointsAt(tracks, maskId, kept, key.t, value);
        return pids.map((pid) => points[pid]!);
      };
      const shape = insertPoint(line(undefined, order), i, u);
      // The points keep the shape's own values, but the new one sits on the line as it is drawn.
      if (own.length > 0) shape[i + 1] = insertPoint(line(drawnAt(k), [before, after]), 0, u)[1]!;
      return { ...key, value: Object.fromEntries(ids.map((pid, j) => [pid, { ...shape[j]! }])) };
    });
    next[shapePath(maskId)] = { ...track, keys };
  }
  for (const path of own) {
    const handle = path.split(".").at(-1)!;
    if (handle.startsWith("out")) next[path] = scaleTrack(animation[path]!, u);
    if (handle.startsWith("in")) next[path] = scaleTrack(animation[path]!, 1 - u);
  }
  return next;
}

/**
 * The tracks for a path mask that has exactly `points` now: a removed point leaves every key of the
 * whole shape and takes its own tracks, and one a key lacks is still there, as given.
 */
export function withPointsOf(
  animation: Record<string, KeyTrack>,
  maskId: MaskId,
  points: Record<PointId, PathPoint>,
): Record<string, KeyTrack> {
  const path = shapePath(maskId);
  const gone = (at: string) =>
    at.startsWith(`${path}.`) && !Object.hasOwn(points, at.slice(path.length + 1).split(".")[0]!);
  const next = withoutTracks(animation, gone) ?? {};
  const track = shapeTrackOf(next, maskId);
  if (!track) return next;
  const given = Object.entries(points);
  const fitted = (key: Keyframe): Keyframe => {
    const shape = isPlainObject(key.value) ? key.value : {};
    const fits = given.every(([pid]) => isPlainObject(shape[pid]));
    if (fits && Object.keys(shape).length === given.length) return key;
    const value = given.map(([pid, point]) => [
      pid,
      isPlainObject(shape[pid]) ? shape[pid] : { ...point },
    ]);
    return { ...key, value: Object.fromEntries(value) as KeyValue };
  };
  next[path] = { ...track, keys: track.keys.map(fitted) };
  return next;
}

/**
 * The tracks with the changed coordinates keyed at content time `t`: each on its own track where it
 * has one, all others in one key of the whole shape (whose track is made if needed, eased). Past the
 * ends of a track that repeats, the key goes to the time of its keys that shows at `t`. `reach` is
 * asked where a key lands: which keys it updates there.
 */
export function withPointKeys(
  animation: Record<string, KeyTrack>,
  maskId: MaskId,
  points: Record<PointId, PathPoint>,
  changes: readonly PointChange[],
  t: Micros,
  reach: (t: Micros) => KeyReach,
): Record<string, KeyTrack> {
  const next = { ...animation };
  const shared = changes.filter(({ pid, coord, value }) => {
    const path = pointPath(maskId, pid, coord);
    const own = animation[path];
    if (own) {
      // shortcut: an `offset` track adds up lap by lap, so its key goes at `t` and lengthens the
      // laps; writing inside them needs the value less the laps' gain.
      const adds = own.before === "offset" || own.after === "offset";
      const at = adds ? t : timeInKeys(own, t);
      next[path] = writeKey(own, at, value, reach(at));
    }
    return !own;
  });
  if (shared.length === 0) return next;
  const known = shapeTrackOf(animation, maskId);
  const track = known ?? shapeTrack([]);
  // Past the ends of a loop, a key would change its laps, and with them the whole mask.
  const at = timeInKeys(track, t);
  // A key this near is updated where it is, so what didn't change keeps the value it has there.
  const near = keyNear(track, at, reach(at));
  const shape = pointsAt(animation, maskId, points, near?.t ?? at, near?.value);
  // An insert may have made the track with these values in every key already.
  if (known && shared.every(({ pid, coord, value }) => shape[pid]![coord] === value)) return next;
  for (const { pid, coord, value } of shared) shape[pid]![coord] = value;
  const value = shape as unknown as KeyValue;
  next[shapePath(maskId)] = writeKey(track, at, value, reach(at), firstEase(track));
  return next;
}

/**
 * A `number` track for each of a point's six coordinates that has none, moving exactly as the
 * point does on the shape track: a `mix` track moves every member by the same progress.
 */
export function withOwnPoint(
  animation: Record<string, KeyTrack>,
  maskId: MaskId,
  pointId: PointId,
  stored: PathPoint,
  track: KeyTrack,
): Record<string, KeyTrack> {
  const next = { ...animation };
  // `offset` adds up on numbers only: on the shape it plays as a loop.
  const loop = (side: KeyLoop) => (side === "offset" ? "loop" : side);
  const { before, after } = track;
  for (const c of POINT_COORDS) {
    const path = pointPath(maskId, pointId, c);
    if (next[path]) continue;
    const keys = track.keys.map((key) => {
      const points = pointsAt(undefined, maskId, { [pointId]: stored }, key.t, key.value);
      return { ...key, id: createId("key"), value: points[pointId]![c] };
    });
    next[path] = {
      shared: true,
      blend: "number",
      keys,
      ...(before && { before: loop(before) }),
      ...(after && { after: loop(after) }),
    };
  }
  return next;
}
