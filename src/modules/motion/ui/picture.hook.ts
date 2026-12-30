import { useEffect, useMemo, useState } from "react";
import { useStore } from "zustand";
import { createLogger, useModule } from "@/core";
import { elementRef } from "@/modules/element";
import { fontsRef } from "@/modules/fonts";
import { mediaRef } from "@/modules/media";
import { previewRef } from "@/modules/preview";
import { projectRef, type Clip } from "@/modules/project";
import { looksSame, pictureOf, takePictures } from "../motion.picture";
import { motionRef } from "../motion.ref";
import type { ClipPicture } from "../motion.types";

const log = createLogger("motion");

/**
 * The clip's small picture for the tiles, taken once for the clip and again when what it looks like
 * changes: the old one stays meanwhile. Undefined until the first one is there. Kept in the tab's view state,
 * where the marks on the timeline and on the canvas find it.
 */
export function useClipPicture(clip: Clip): ClipPicture | undefined {
  const project = useModule(projectRef).store;
  const elements = useModule(elementRef);
  const fonts = useModule(fontsRef);
  const media = useModule(mediaRef);
  const preview = useModule(previewRef);
  const { view } = useModule(motionRef);
  const taken = useStore(view, ({ picture }) => (picture?.look.id === clip.id ? picture : null));
  const [look, setLook] = useState(clip);
  if (look !== clip && !looksSame(look, clip)) setLook(clip);
  // A file still being read has no size yet.
  const width = useStore(media.probes, (s) => s.probes[look.mediaId ?? ""]?.width);

  useEffect(() => {
    const state = project.getState();
    const now = state.clips[look.id];
    if (!now) return;
    const wanted = new AbortController();
    const take = async () => {
      const deps = { elements, fonts, media, preview };
      for await (const picture of takePictures(deps, state, now, wanted.signal)) {
        if (!wanted.signal.aborted) view.setState({ picture });
      }
    };
    take().catch((error: unknown) =>
      // The tiles go on with the clip's icon: nothing the user has to act on.
      log.warn(`No picture of clip "${look.id}" for its animation`, error),
    );
    return () => wanted.abort();
  }, [look, width, project, elements, fonts, media, preview, view]);

  return useMemo(() => (taken ? pictureOf(clip, taken) : undefined), [clip, taken]);
}
