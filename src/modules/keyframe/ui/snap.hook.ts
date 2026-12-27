import { useCallback } from "react";
import { useModule } from "@/core";
import type { KeyRef } from "@/modules/animation";
import { previewRef } from "@/modules/preview";
import type { KeySnap } from "../keyframe.types";
import { snapTargets } from "../logic/snap";
import { useCurrentOwnerOf } from "./owner.hook";

/**
 * What a drag of `dragged` keys snaps to, read when it starts: the playhead, the ends of the keys'
 * clips and their owners' other keys, and the frame of the first key's owner. The answer asked at
 * each move has no targets while Ctrl is held; frames always apply.
 */
export function useKeySnap(): (dragged: readonly KeyRef[]) => (ctrl: boolean) => KeySnap {
  const ownerOf = useCurrentOwnerOf();
  const { playback } = useModule(previewRef);
  return useCallback(
    (dragged) => {
      const frame = (dragged[0] && ownerOf(dragged[0].ownerId)?.frame) || 0;
      const targets = snapTargets(ownerOf, dragged, playback.getTime());
      return (ctrl) => ({ targets: ctrl ? [] : targets, frame });
    },
    [ownerOf, playback],
  );
}
