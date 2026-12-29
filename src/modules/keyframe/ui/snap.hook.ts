import { useCallback } from "react";
import { useModule } from "@/core";
import type { KeyRef } from "@/modules/animation";
import { previewRef } from "@/modules/preview";
import type { KeySnap } from "../keyframe.types";
import { snapTargets } from "../logic/snap";
import { useCurrentOwnerOf } from "./owner.hook";

/**
 * What a drag of `dragged` keys snaps to, read when it starts: the playhead, the ends of the keys'
 * clips and their owners' other keys (all of them for `copies`), and the frame of the first key's
 * owner. The answer asked at each move has no targets while Ctrl is held; frames always apply.
 */
export function useKeySnap(): (
  dragged: readonly KeyRef[],
  copies?: boolean,
) => (ctrl: boolean) => KeySnap {
  const ownerOf = useCurrentOwnerOf();
  const { playback } = useModule(previewRef);
  return useCallback(
    (dragged, copies) => {
      const fps = (dragged[0] && ownerOf(dragged[0].ownerId)?.fps) || 0;
      const targets = snapTargets(ownerOf, dragged, playback.getTime(), copies);
      return (ctrl) => ({ targets: ctrl ? [] : targets, fps });
    },
    [ownerOf, playback],
  );
}
