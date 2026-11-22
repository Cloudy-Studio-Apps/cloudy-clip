import type { CommandContext } from "@/core";
import { CommandFailure } from "@/core";
import { mediaRef } from "@/modules/media";
import type { Clip, ClipMask, ProjectState } from "@/modules/project";
import type { AutoShape, AutoTarget } from "./automask.types";

/** The clip's picture, or `automask.clip_not_found`, `automask.not_media` and `automask.invalid`. */
export function requireTarget(ctx: CommandContext, state: ProjectState, id: string): AutoTarget {
  const clip = Object.hasOwn(state.clips, id) ? state.clips[id] : undefined;
  if (!clip) throw new CommandFailure("automask.clip_not_found", `No clip "${id}".`);
  const media = clip.mediaId ? state.media[clip.mediaId] : undefined;
  if (!media || media.kind === "audio" || state.tracks[clip.trackId]?.kind !== "video") {
    throw new CommandFailure("automask.not_media", `Clip "${id}" is not a video or a still.`);
  }
  const api = ctx.require(mediaRef);
  if (api.animation(media.id)) {
    throw new CommandFailure("automask.not_media", "Animated images can't be auto masked.");
  }
  const picture = api.pictureMeta(media.id);
  if (!picture) throw new CommandFailure("automask.invalid", "The file is still being read.");
  return { clip, media, picture, still: media.kind === "image" };
}

/** The auto mask, or `automask.not_found` (also for a mask of another kind). */
export function requireAuto(clip: Clip, maskId: string): ClipMask & { shape: AutoShape } {
  const mask = clip.masks && Object.hasOwn(clip.masks, maskId) ? clip.masks[maskId] : undefined;
  if (!mask || mask.shape.kind !== "auto") {
    throw new CommandFailure(
      "automask.not_found",
      `Clip "${clip.id}" has no auto mask "${maskId}".`,
    );
  }
  return mask as ClipMask & { shape: AutoShape };
}
