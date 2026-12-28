import { clamp01, type ModuleContext } from "@/core";
import { pause, previewRef } from "@/modules/preview";
import {
  animatedClip,
  clipTransform,
  followedClip,
  lapAt,
  pathPointAt,
  placeOf,
  progressAt,
  projectRef,
  type FollowLive,
} from "@/modules/project";
import type { CanvasMove } from "@/modules/transform";
import { startDrag } from "@/ui";
import { placeAlong } from "../logic/along";
import { markPath } from "../path.mark.commands";

/**
 * Dragging the picture of a clip that follows a path moves it along the path, in the lap playing: it is
 * drawn at the nearest place, and release marks that place at the playhead (one `path.mark`). Its own
 * distance from the path stays, and so does the branch it is on where the path crosses itself. A lap has
 * two ends, so on a closed path it waits at the start point while the pointer is past it. Playback
 * pauses, so the mark is on the frame seen. Escape puts it back.
 */
export function alongMove(ctx: ModuleContext): CanvasMove {
  return {
    id: "path.along",
    start({ clipId, down, frame, format, show }) {
      const { clips, paths } = ctx.require(projectRef).store.getState();
      const clip = clips[clipId];
      const path = paths?.[clip?.follow?.pathId ?? ""];
      if (!clip || !path) return false;
      const { playback } = ctx.require(previewRef);
      const box = frame.getBoundingClientRect();
      const now = () => {
        const time = playback.getTime();
        const follow = animatedClip(clip, time).follow!;
        const progress = Number(follow.progress);
        const place = placeOf(follow, progress);
        const spot = pathPointAt(path, place);
        return { time, follow, lap: lapAt(follow, progress), place, spot };
      };
      let held: ReturnType<typeof now> | null = null;
      const draw = (time: number, live?: FollowLive) =>
        show(clipTransform(followedClip(clip, time, paths, live)));
      startDrag({
        event: down,
        perFrame: true,
        onMove(dx, dy) {
          if (!held && playback.isPlaying()) void ctx.bus.run(pause, {});
          held ??= now();
          const { time, follow, lap, spot } = held;
          const at = {
            x: spot.x + (dx / box.width) * format.width,
            y: spot.y + (dy / box.height) * format.height,
          };
          held.place = placeAlong(path, at, held.place);
          draw(time, { follow: { progress: progressAt(follow, lap, clamp01(held.place)) } });
        },
        onEnd() {
          if (!held) return;
          const { time, place } = held;
          // The picture stays where it was dropped until the command has written it.
          void ctx.bus
            .run(markPath, { clipId, at: playback.getTime(), place: clamp01(place) })
            .then(({ ok }) => {
              if (!ok) draw(time);
              show(null);
            });
        },
        onCancel() {
          if (!held) return;
          draw(held.time);
          show(null);
        },
      });
      return true;
    },
  };
}
