import { useEffect, useMemo, useState } from "react";
import { useStore } from "zustand";
import { createLogger, useModule } from "@/core";
import { elementRef } from "@/modules/element";
import { fontsRef } from "@/modules/fonts";
import { mediaRef } from "@/modules/media";
import { previewRef } from "@/modules/preview";
import { clipShownAt, clipTransform, projectRef, type Clip } from "@/modules/project";
import { motionConfig } from "../motion.config";
import { pictureTime, takePicture } from "../motion.picture";
import type { ClipPicture } from "../motion.types";

const elsewhere: readonly (keyof Clip)[] = motionConfig.picture.elsewhere;
const log = createLogger("motion");

/** Whether a clip changed only in what a tile's picture leaves out. */
function looksSame(a: Clip, b: Clip): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)] as (keyof Clip)[]);
  return [...keys].every((key) => elsewhere.includes(key) || a[key] === b[key]);
}

/**
 * The clip's small picture for the tiles, taken once for the clip and again when what it looks like
 * changes: the old one stays meanwhile. Undefined until the first one is there. Never in history.
 */
export function useClipPicture(clip: Clip): ClipPicture | undefined {
  const project = useModule(projectRef).store;
  const elements = useModule(elementRef);
  const fonts = useModule(fontsRef);
  const media = useModule(mediaRef);
  const preview = useModule(previewRef);
  const [look, setLook] = useState(clip);
  if (look !== clip && !looksSame(look, clip)) setLook(clip);
  // A file still being read has no size yet.
  const width = useStore(media.probes, (s) => s.probes[look.mediaId ?? ""]?.width);
  const [taken, setTaken] = useState<{ clipId: string; image: HTMLCanvasElement }>();

  useEffect(() => {
    let wanted = true;
    const state = project.getState();
    const now = state.clips[look.id];
    if (!now) return;
    takePicture({ elements, fonts, media, preview }, state, now).then(
      (image) => wanted && image && setTaken({ clipId: look.id, image }),
      // The tiles go on with the clip's icon: nothing the user has to act on.
      (error: unknown) => log.warn(`No picture of clip "${look.id}" for its animation`, error),
    );
    return () => {
      wanted = false;
    };
  }, [look, width, project, elements, fonts, media, preview]);

  const image = taken?.clipId === clip.id ? taken.image : undefined;
  return useMemo(
    () => image && { image, transform: clipTransform(clipShownAt(clip, pictureTime(clip))) },
    [clip, image],
  );
}
