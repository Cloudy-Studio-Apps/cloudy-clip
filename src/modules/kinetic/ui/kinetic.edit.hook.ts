import { useEffect, useMemo } from "react";
import { useKernel, useModule } from "@/core";
import { createPropsLive } from "@/modules/inspector";
import { previewRef } from "@/modules/preview";
import { projectRef, type ClipId } from "@/modules/project";
import type { TextWhen } from "@/modules/text";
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
  const preview = useModule(previewRef);
  const api = useModule(kineticRef);
  const animationId = animation.id;
  const key = JSON.stringify(
    entries.map(({ clip, animation: own }) => [clip.id, own.preset, own.when]),
  );

  const edit = useMemo(() => {
    const about = JSON.parse(key) as [ClipId, string, TextWhen][];
    const clipIds = about.map(([id]) => id);
    const present = () => {
      const { clips } = project.getState();
      return about.every(([id, preset, when]) => {
        const clip = clips[id];
        return (
          clip !== undefined &&
          animationsOf(clip).some(
            (own) => own.id === animationId && own.preset === preset && own.when === when,
          )
        );
      });
    };
    const set = async (change: AnimationEdit) => {
      const result = await bus.run(changeAnimation, { clipIds, animationId, ...change });
      if (result.ok) api.playOnce(clipIds, animationId);
    };
    const shown = (id: ClipId, change: AnimationEdit) => {
      try {
        const clip = project.getState().clips[id]!;
        const asked = { op: "change", id: animationId, ...change } as const;
        return { animations: changedAnimations(api, clip, asked) };
      } catch {
        // What it can't be is told on the release, by the command.
        return null;
      }
    };
    const live = createPropsLive({
      preview(change) {
        const held = change !== null && present();
        for (const id of clipIds) preview.previewProps(id, held ? shown(id, change) : null);
      },
      // The clips can differ: the command itself leaves out those that stay the same.
      read: () => (present() ? {} : null),
      commit: set,
    });
    const editor: AnimationEditor = {
      set: (change) => void set(change),
      input: (change) => live.input({ ...change }),
      commit: (change) => live.commit({ ...change }),
      cancel: live.cancel,
      remove: () => void bus.run(removeAnimations, { clipIds, animationIds: [animationId] }),
    };
    return { editor, dispose: live.dispose };
  }, [animationId, api, bus, key, preview, project]);

  useEffect(() => edit.dispose, [edit]);
  return edit.editor;
}
