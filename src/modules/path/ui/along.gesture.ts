import type { ModuleContext } from "@/core";
import { pause, previewRef } from "@/modules/preview";
import {
  animatedClip,
  lapAt,
  nearestPlace,
  pathPointAt,
  placeOf,
  progressAt,
  projectRef,
} from "@/modules/project";
import type { CanvasMove } from "@/modules/transform";
import { startDrag } from "@/ui";
import { markPath } from "../path.mark.commands";

/**
 * Dragging the picture of a clip that follows a path moves it along the path, in the lap playing: the
 * preview shows it at the nearest place, and release marks that place at the playhead (one
 * `path.mark`). Its own distance from the path stays, and so does the branch it is on where the path
 * crosses itself. Playback pauses, so the mark is on the frame seen. Escape puts it back.
 */
export function alongMove(ctx: ModuleContext): CanvasMove {
  return {
    id: "path.along",
    start({ clipId, down, frame, format }) {
      const { clips, paths } = ctx.require(projectRef).store.getState();
      const clip = clips[clipId];
      const path = paths?.[clip?.follow?.pathId ?? ""];
      if (!clip || !path) return false;
      const { playback, previewProps } = ctx.require(previewRef);
      const box = frame.getBoundingClientRect();
      const now = () => {
        const follow = animatedClip(clip, playback.getTime()).follow!;
        const progress = Number(follow.progress);
        const place = placeOf(follow, progress);
        return { follow, lap: lapAt(follow, progress), place, spot: pathPointAt(path, place) };
      };
      let held: ReturnType<typeof now> | null = null;
      startDrag({
        event: down,
        perFrame: true,
        onMove(dx, dy) {
          if (!held && playback.isPlaying()) void ctx.bus.run(pause, {});
          held ??= now();
          const { follow, lap, spot } = held;
          const at = {
            x: spot.x + (dx / box.width) * format.width,
            y: spot.y + (dy / box.height) * format.height,
          };
          held.place = nearestPlace(path, at, held.place);
          previewProps(clipId, { follow: { progress: progressAt(follow, lap, held.place) } });
        },
        onEnd() {
          if (!held) return;
          const { place } = held;
          // The picture stays where it was dropped until the command has written it.
          void ctx.bus
            .run(markPath, { clipId, at: playback.getTime(), place })
            .finally(() => previewProps(clipId, null));
        },
        onCancel() {
          if (held) previewProps(clipId, null);
        },
      });
      return true;
    },
  };
}
