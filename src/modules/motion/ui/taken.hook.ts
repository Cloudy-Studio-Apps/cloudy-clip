import { useMemo } from "react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import type { Clip } from "@/modules/project";
import { looksSame, pictureOf } from "../motion.picture";
import { motionRef } from "../motion.ref";
import type { ClipPicture } from "../motion.types";

/**
 * The picture the tab took of this clip, while the clip still looks like it. It never takes one: undefined
 * when there is none, or it isn't `wanted`.
 */
export function useTakenPicture(clip: Clip, wanted: boolean): ClipPicture | undefined {
  const { view } = useModule(motionRef);
  const taken = useStore(view, ({ picture }) =>
    wanted && picture && looksSame(picture.look, clip) ? picture : null,
  );
  return useMemo(() => (taken ? pictureOf(clip, taken) : undefined), [clip, taken]);
}
