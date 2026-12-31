/** A clip's shared values, copied: what a split or a freeze carries to the new clip. */
import { clipComposite, clipTransform } from "../project.geometry";
import type { Clip, SharedGroupValues } from "../project.types";
import { clipSpace } from "./space";

/** How each shared group of a clip that has it is copied; a new group that isn't here doesn't compile. */
const COPY: { [K in keyof SharedGroupValues]: (clip: Clip) => SharedGroupValues[K] } = {
  transform: (clip) => ({ ...clipTransform(clip) }),
  composite: (clip) => clipComposite(clip),
  follow: (clip) => ({ ...clip.follow! }),
  space: (clip) => clipSpace(clip),
};

/** A clip's shared values (transform, composite, follow, …), copied and filled in: what a split or a freeze carries. */
export function sharedValues(clip: Clip): Partial<SharedGroupValues> {
  const keys = Object.keys(COPY) as (keyof SharedGroupValues)[];
  return Object.fromEntries(
    keys.filter((key) => clip[key] !== undefined).map((key) => [key, COPY[key](clip)]),
  );
}
