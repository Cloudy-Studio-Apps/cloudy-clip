import type { StoreApi } from "zustand/vanilla";
import type { MediaApi } from "@/modules/media";
import type { MaskSource } from "@/modules/preview";
import type { Clip, ClipMask, ProjectState } from "@/modules/project";
import { revisionOf } from "./automask.follow";
import type { AutomaskJobs, AutomaskStatus, AutomaskUi, Want } from "./automask.types";
import { wantOf } from "./logic/segments";

/**
 * Where the preview's engines get an auto mask's matte: the one made for the mask as it is now
 * (so an export draws its own snapshot's), else the last one made for it while a new one is on the
 * way. Never made, or a video mask with no range: none, the mask is off. The mask being picked is
 * off in the live preview, so its whole picture shows to click on.
 */
export function createAutoMaskSource(
  project: Pick<StoreApi<ProjectState>, "getState">,
  media: Pick<MediaApi, "getProbe" | "derivedFileUrl">,
  status: StoreApi<AutomaskStatus>,
  jobs: Pick<AutomaskJobs, "made" | "prepare">,
  ui: Pick<StoreApi<AutomaskUi>, "getState">,
): MaskSource {
  // Names are hashes, and `url` is asked at every frame: kept per shape until it changes.
  const known = new WeakMap<object, Map<string, Want | null>>();
  const wantFor = (clip: Clip, mask: ClipMask, reversed: boolean): Want | null => {
    const revision = clip.mediaId ? revisionOf(media, clip.mediaId) : undefined;
    const key = `${clip.id}/${mask.id}/${clip.mediaId}@${revision}/${reversed}`;
    let byKey = known.get(mask.shape);
    if (!byKey) known.set(mask.shape, (byKey = new Map()));
    if (!byKey.has(key)) {
      const want = wantOf(project.getState(), () => revision, clip, mask);
      byKey.set(key, want && { ...want, reversed: !want.still && reversed });
    }
    return byKey.get(key) ?? null;
  };
  return {
    kind: "auto",
    url(clip, mask, { reversed, live }) {
      if (mask.shape.kind !== "auto" || !clip.mediaId) return null;
      const picking = ui.getState().picking;
      if (live && picking?.clipId === clip.id && picking.maskId === mask.id) return null;
      const want = wantFor(clip, mask, reversed);
      const made = want ? jobs.made(want.matte, want.reversed) : undefined;
      const last = made ?? status.getState().masks[`${clip.id}/${mask.id}`]?.lastMatte;
      if (!last || (!last.still && mask.shape.range === null)) return null;
      const name = reversed && !last.still ? last.reversed : last.name;
      if (!name) return null;
      const url = media.derivedFileUrl(clip.mediaId, name);
      return { url, from: last.from, to: last.to, still: last.still };
    },
    async prepare(clip, mask, { reversed }, onProgress) {
      // A mask with nothing to make (never tracked) draws as off, as in the preview.
      const want = wantFor(clip, mask, reversed);
      if (want) await jobs.prepare(want, onProgress);
    },
  };
}
