import { useStore } from "zustand";
import { useModule } from "@/core";
import { NO_CARDS_OWNER, previewRef } from "@/modules/preview";
import { isInSpace, projectRef } from "@/modules/project";
import { useVisibleLayers } from "./layers.hook";

/** Says over the frame that a clip in space on screen is shown flat, while a tool has the preview do so. */
export function FlatNote() {
  const isFlat = useStore(useModule(previewRef).picture.view, ({ flat }) =>
    flat.some((owner) => owner !== NO_CARDS_OWNER),
  );
  return isFlat ? <Note /> : null;
}

/** Mounted only while drawing flat, so the layers are followed only then. */
function Note() {
  const clips = useStore(useModule(projectRef).store.api, (s) => s.clips);
  const isSeen = useVisibleLayers().some(({ clipId }) => {
    const clip = clips[clipId];
    return clip !== undefined && isInSpace(clip);
  });
  if (!isSeen) return null;
  return (
    // Under the bars the tools put at the top, and clear of the hint at the bottom.
    <div
      role="status"
      className="absolute inset-x-0 top-12 mx-auto w-fit max-w-[90%] rounded-sm bg-popover/85 px-2 py-0.5 text-center text-xs text-muted-foreground"
    >
      Shown flat while you edit
    </div>
  );
}
