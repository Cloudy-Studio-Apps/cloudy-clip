import { useCallback, useState } from "react";
import { notify, toAppError, useKernel, useModule } from "@/core";
import { animationRef } from "@/modules/animation";
import { elementRef } from "@/modules/element";
import { projectRef, type Clip, type MotionPart } from "@/modules/project";
import { meeting } from "../logic/overlap";
import { setMotion } from "../motion.commands";
import { motionConfig } from "../motion.config";
import { motionRef } from "../motion.ref";
import type { KeysAsked } from "../motion.tab.types";
import type { MotionChange } from "../motion.types";

/**
 * Puts a preset on clips as a part, or something that moves on the part they have, then plays it once. When a
 * clip's keys would meet movement they didn't, `asked` holds the question first; swapping one movement for another
 * never asks.
 */
export function useAddPart() {
  const { bus } = useKernel();
  const project = useModule(projectRef).store;
  const animation = useModule(animationRef);
  const elements = useModule(elementRef);
  const motion = useModule(motionRef);
  const [asked, setAsked] = useState<KeysAsked | null>(null);

  const add = useCallback(
    (
      clips: readonly Clip[],
      part: MotionPart,
      change: Omit<MotionChange, "part">,
      adding: string,
    ) => {
      const state = project.getState();
      const labels = new Map<string, string>();
      let met: Clip[];
      const meets = (clip: Clip) => meeting(animation, state, clip, part) !== undefined;
      try {
        met = clips.filter((clip) => {
          const next = { ...clip, motion: motion.changed(state, clip, { part, ...change }) };
          const found = meeting(animation, state, next, part);
          for (const path of found?.paths ?? []) {
            labels.set(path, animation.field(found!.owner, path)?.label ?? path);
          }
          return found !== undefined;
        });
      } catch (error) {
        return notify("error", toAppError(error).message);
      }
      const nameOf = (clip: Clip) =>
        elements
          .get(clip.kind)
          ?.definition.display(clip, { project: state, track: state.tracks[clip.trackId] }).label ??
        clip.kind;
      const run = async (keys: "keep" | "replace") => {
        const clipIds = clips.map(({ id }) => id);
        const result = await bus.run(setMotion, { clipIds, part, keys, ...change });
        if (!result.ok) return;
        const why = new Set(
          Object.values(result.value.kept).flatMap((fields) =>
            Object.entries(fields).map(
              ([path, reason]) =>
                `${labels.get(path) ?? path} keeps its keyframes: ${motionConfig.kept[reason]}.`,
            ),
          ),
        );
        for (const message of why) notify("info", message);
        motion.view.setState({ part, choosing: false });
        motion.playPart(clipIds, part);
      };
      if (met.every(meets)) return void run("keep");
      setAsked({
        part,
        adding,
        clips: met.map(nameOf),
        // In the order the fields are listed everywhere.
        fields: motionConfig.keyPaths.flatMap((path) => labels.get(path) ?? []),
        answer(keys) {
          setAsked(null);
          void run(keys);
        },
      });
    },
    [animation, bus, elements, motion, project],
  );
  return { add, asked, dismiss: useCallback(() => setAsked(null), []) };
}
