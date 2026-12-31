import { useCallback } from "react";
import { useKernel, useModule } from "@/core";
import { useClipsLive } from "@/modules/inspector";
import { projectRef, type Clip, type ClipId } from "@/modules/project";
import { animationsOf, changedAnimations } from "../kinetic.change";
import { changeAnimation, removeAnimations } from "../kinetic.commands";
import { kineticRef } from "../kinetic.ref";
import type { AnimationEdit, AnimationEditor, SharedAnimation } from "../kinetic.types";

/**
 * Changes an animation on the clips that have it: a slider draws live on every one of them and sends
 * one `kinetic.change` on release, and then it plays once. A live edit belongs to the animation it
 * began on: once that is another preset, plays at another time, or is gone, it is dropped.
 */
export function useAnimationEdit({ animation, entries }: SharedAnimation): AnimationEditor {
  const { bus } = useKernel();
  const project = useModule(projectRef).store;
  const api = useModule(kineticRef);
  const animationId = animation.id;

  const about = useCallback(
    (clip: Clip) => {
      const own = animationsOf(clip).find(({ id }) => id === animationId);
      return own && `${own.preset}:${own.when}`;
    },
    [animationId],
  );
  const shown = useCallback(
    (id: ClipId, change: AnimationEdit) => {
      const clip = project.getState().clips[id]!;
      const asked = { op: "change", id: animationId, ...change } as const;
      return { animations: changedAnimations(api, clip, asked) };
    },
    [animationId, api, project],
  );
  const commit = useCallback(
    async (clipIds: readonly ClipId[], change: AnimationEdit) => {
      const ids = [...clipIds];
      const result = await bus.run(changeAnimation, { clipIds: ids, animationId, ...change });
      if (result.ok) api.playOnce(ids, animationId);
    },
    [animationId, api, bus],
  );
  const clips = entries.map(({ clip }) => clip);
  const { key, live, set } = useClipsLive({ clips, about, shown, commit });

  return {
    key,
    set,
    input: (change) => live.input({ ...change }),
    commit: (change) => live.commit({ ...change }),
    cancel: live.cancel,
    remove: () =>
      void bus.run(removeAnimations, {
        clipIds: clips.map(({ id }) => id),
        animationIds: [animationId],
      }),
  };
}
