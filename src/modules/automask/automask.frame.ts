import type { MediaApi } from "@/modules/media";
import { sourceSpan, sourceTimeAt, type Clip, type ProjectState } from "@/modules/project";
import { revisionOf } from "./automask.follow";
import { promptOf } from "./automask.steps";
import type { AutoShape, AutomaskService, FrameSource, RefineInput } from "./automask.types";
import { snapWithin } from "./logic/frames";
import { segmentsOf } from "./logic/segments";

/**
 * Where the mask of an auto mask shows on the frame at timeline time `at`: a clicked frame comes
 * from `automask_frame` (its own clicks), a tracked one from the raw tracked result. Null when the
 * frame has neither (nothing clicked or tracked there yet, or the file is still being read).
 */
export function frameSource(
  service: AutomaskService,
  media: Pick<MediaApi, "getProbe" | "pictureMeta">,
  project: Pick<ProjectState, "media">,
  clip: Clip,
  shape: AutoShape,
  at: number,
  /** Loads the frame refined with these values (the section's slider preview) instead of raw. */
  refine?: RefineInput,
): FrameSource | null {
  const { mediaId } = clip;
  const asset = mediaId ? project.media[mediaId] : undefined;
  const picture = mediaId ? media.pictureMeta(mediaId) : undefined;
  const revision = mediaId ? revisionOf(media, mediaId) : undefined;
  if (!mediaId || !asset || !picture || revision === undefined) return null;
  const still = asset.kind === "image";
  const hi = Math.min(clip.sourceIn + sourceSpan(clip), picture.duration);
  const t = still ? 0 : snapWithin(sourceTimeAt(clip, at), picture.fps, clip.sourceIn, hi);
  const prompt = shape.prompts.find((p) => p.at === t);
  if (prompt) {
    return {
      key: `p${JSON.stringify(prompt)}${shape.quality}${JSON.stringify(refine)}`,
      load: async () => ({
        mask: refine
          ? await service.refineFrame(mediaId, null, t, promptOf(prompt), shape.quality, refine)
          : await service.frame(mediaId, t, shape.quality, prompt.points, prompt.box),
        prompt,
      }),
    };
  }
  const { range } = shape;
  if (still || !range || t < range.from || t > range.to) return null;
  const segment = segmentsOf(shape, `${mediaId}@${revision}`).find((s) => t >= s.from && t <= s.to);
  if (!segment) return null;
  return {
    key: `${segment.name}@${t}${JSON.stringify(refine)}`,
    load: async () => ({
      mask: refine
        ? await service.refineFrame(mediaId, segment.name, t, null, shape.quality, refine)
        : await service.rawFrame(mediaId, segment.name, t),
      prompt: null,
    }),
  };
}
