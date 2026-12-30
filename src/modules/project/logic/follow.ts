import type { Draft } from "immer";
import { createId, type Micros } from "@/core";
import { clipTransform } from "../project.geometry";
import type {
  Clip,
  ClipFollow,
  ClipId,
  CompositionId,
  FollowLive,
  FollowShift,
  KeyTrack,
  MotionPath,
  PathId,
  ProjectState,
} from "../project.types";
import { animatedClip, clipShownAt } from "./animate";
import { warpPoints } from "./bezier";
import { placeOf } from "./laps";
import { pathPointAt } from "./path";
import { KEY_PATHS, isUnder } from "./key.paths";
import { setAnimation } from "./keys";

/** A clip that follows no path: what the `follow` group holds by default. */
export const NO_FOLLOW: ClipFollow = {
  pathId: "",
  progress: 0,
  orient: false,
  repeat: "once",
  laps: 1,
};

/**
 * What following its path adds to a clip's transform, read from the clip as it is (pass an
 * animated clip for a moment). Null when it follows nothing or its path is missing.
 */
export function followShift(clip: Clip, paths: ProjectState["paths"]): FollowShift | null {
  const follow = clip.follow;
  const path = follow?.pathId ? paths?.[follow.pathId] : undefined;
  if (!follow || !path) return null;
  const at = pathPointAt(path, placeOf(follow, Number(follow.progress ?? 0)));
  return { x: at.x, y: at.y, rotation: follow.orient ? at.angle : 0 };
}

/**
 * The clip as it is placed at a timeline time: `animatedClip`, then `live` values over it (an
 * unsaved edit in progress, such as a slider being dragged: the offset and the follow settings),
 * then, when it follows a path, its position moved onto the path (its own `x`, `y` being the
 * offset) and, with orient, the path's direction added to its rotation. Without its motion:
 * a placement of a picture reads clips through `placedClip`.
 */
export function followedClip(
  clip: Clip,
  time: Micros,
  paths: ProjectState["paths"],
  live?: FollowLive,
): Clip {
  let placed = animatedClip(clip, time);
  if (live?.transform || live?.follow) {
    placed = {
      ...placed,
      transform: clipTransform(placed, live.transform),
      ...(placed.follow && { follow: { ...placed.follow, ...live.follow } }),
    };
  }
  const shift = followShift(placed, paths);
  if (!shift) return placed;
  const t = clipTransform(placed);
  return {
    ...placed,
    transform: { ...t, x: t.x + shift.x, y: t.y + shift.y, rotation: t.rotation + shift.rotation },
  };
}

const SHIFTED = {
  [KEY_PATHS.x]: "x",
  [KEY_PATHS.y]: "y",
  [KEY_PATHS.rotation]: "rotation",
} as const;

/**
 * The clip no longer following its path, left where it was at `at` (timeline time, brought into
 * the clip): the path's shift there is added to its static position and rotation and to every
 * key of them, and its follow and Progress keys are dropped. `from` is the clip whose shift is taken,
 * for the parts of a split clip, which all take the one of the part at `at`.
 */
export function bakeFollow(
  clip: Clip,
  paths: ProjectState["paths"],
  at: Micros,
  from: Clip = clip,
): Clip {
  const shift = followShift(clipShownAt(from, at), paths);
  const animation: Record<string, KeyTrack> = {};
  for (const [path, track] of Object.entries(clip.animation ?? {})) {
    if (isUnder(path, "follow")) continue;
    const field = SHIFTED[path as keyof typeof SHIFTED];
    animation[path] =
      shift && field
        ? {
            ...track,
            keys: track.keys.map((k) => ({ ...k, value: Number(k.value) + shift[field] })),
          }
        : track;
  }
  const baked: Clip = { ...clip };
  delete baked.follow;
  setAnimation(baked, animation);
  if (shift) {
    const t = clipTransform(clip);
    baked.transform = {
      ...t,
      x: t.x + shift.x,
      y: t.y + shift.y,
      rotation: t.rotation + shift.rotation,
    };
  }
  return baked;
}

/**
 * Gives each path those clips follow a copy in `compositionId`, and points the clips at the
 * copies. For clips that moved or were copied into another composition.
 */
export function copyFollowedPaths(
  draft: Draft<ProjectState>,
  clipIds: readonly ClipId[],
  compositionId: CompositionId,
): void {
  const copies = new Map<PathId, PathId>();
  for (const clipId of clipIds) {
    const clip = draft.clips[clipId];
    const pathId = clip?.follow?.pathId;
    const path = pathId ? draft.paths?.[pathId] : undefined;
    if (!clip?.follow || !pathId || !path) continue;
    if (path.compositionId === compositionId) continue;
    if (!copies.has(pathId)) {
      const id = createId("path");
      draft.paths![id] = {
        ...path,
        id,
        compositionId,
        points: path.points.map((point) => ({ ...point })),
      };
      copies.set(pathId, id);
    }
    clip.follow.pathId = copies.get(pathId)!;
  }
}

/** A path stretched like a composition being resized: points and handles scaled by `kx`, `ky`. */
export function scalePath(path: MotionPath, kx: number, ky: number): MotionPath {
  const warp = { anchor: { x: 0, y: 0 }, scaleX: kx, scaleY: ky, rotation: 0, dx: 0, dy: 0 };
  return { ...path, points: warpPoints(path.points, warp) };
}
