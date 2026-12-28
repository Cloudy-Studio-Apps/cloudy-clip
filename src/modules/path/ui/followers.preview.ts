import type { PreviewApi } from "@/modules/preview";
import type { ClipId, MotionPath, PathPoint, ProjectApi } from "@/modules/project";
import { movedFollowers } from "../logic/moved";

/**
 * Shows the clips on a path where points not saved yet would have them, also while it plays. Call what it
 * returns with the points of each move, and with the path's own (the same array) to end it.
 */
export function previewFollowers(
  path: MotionPath,
  { playback, previewProps }: PreviewApi,
  { store }: Pick<ProjectApi, "store">,
): (points: PathPoint[]) => void {
  let moved: MotionPath | null = null;
  let shown = new Set<ClipId>();
  let offTime: (() => void) | null = null;
  const draw = () => {
    const now = moved ? movedFollowers(store.getState(), moved, playback.getTime()) : [];
    const here = new Set(now.map(({ clipId }) => clipId));
    for (const clipId of shown) if (!here.has(clipId)) previewProps(clipId, null);
    for (const { clipId, transform } of now) previewProps(clipId, { transform });
    shown = here;
  };
  return (points) => {
    moved = points === path.points ? null : { ...path, points };
    if (moved && !offTime) {
      offTime = playback.onTime(draw); // draws at once
      return;
    }
    draw();
    if (moved) return;
    offTime?.();
    offTime = null;
  };
}
