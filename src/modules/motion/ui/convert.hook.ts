import { useCallback, useState } from "react";
import { notify, toAppError, useKernel, useModule } from "@/core";
import { animationRef } from "@/modules/animation";
import { elementRef } from "@/modules/element";
import { projectRef } from "@/modules/project";
import { changedKeys } from "../logic/convert.track";
import { clipName, inOrder } from "../logic/names";
import { convertMotion } from "../motion.convert.command";
import { motionRef } from "../motion.ref";
import type { KeysAsked, MotionSubject } from "../motion.tab.types";

/** Turns the part of the clips that have it into keyframes; `asked` holds the question first when it rewrites some that are there. */
export function useConvert({ part, having, name }: MotionSubject) {
  const { bus } = useKernel();
  const project = useModule(projectRef).store;
  const animation = useModule(animationRef);
  const elements = useModule(elementRef);
  const motion = useModule(motionRef);
  const [asked, setAsked] = useState<KeysAsked<"convert"> | null>(null);

  const run = useCallback(async () => {
    const before = project.getState();
    const clipIds = having.map(({ id }) => id);
    const result = await bus.run(convertMotion, { clipIds, part });
    if (!result.ok) return;
    const { clips } = project.getState();
    motion.view.setState(({ made }) => {
      const next = { ...made };
      for (const id of clipIds) {
        const keys = Object.entries(clips[id]?.animation ?? {}).flatMap(([path, track]) =>
          changedKeys(track, before.clips[id]?.animation?.[path]).map((key) => ({
            ownerId: id,
            path,
            keyId: key.id,
          })),
        );
        next[id] = { ...next[id], [part]: keys };
      }
      return { made: next };
    });
  }, [bus, having, motion, part, project]);

  const convert = useCallback(() => {
    const state = project.getState();
    const labels = new Map<string, string>();
    try {
      const clips = having.map((clip) => state.clips[clip.id] ?? clip);
      const made = motion.conversions(state, clips, part);
      const met = clips.filter((clip, i) => {
        const { overlaps } = made[i]!;
        const owner = animation.owner(state, clip.id);
        for (const path of overlaps) {
          labels.set(path, (owner && animation.field(owner, path)?.label) ?? path);
        }
        return overlaps.length > 0;
      });
      if (met.length === 0) return void run();
      setAsked({
        kind: "convert",
        part,
        adding: name,
        clips: met.map((clip) => clipName(elements, state, clip)),
        fields: inOrder(labels),
        answer() {
          setAsked(null);
          void run();
        },
      });
    } catch (error) {
      notify("error", toAppError(error).message);
    }
  }, [animation, elements, having, motion, name, part, project, run]);

  return { convert, asked, dismiss: useCallback(() => setAsked(null), []) };
}
