import { defineKeyTarget, keyField } from "@/modules/animation";
import {
  PAN_SIDES,
  VOLUME_DB_MAX,
  VOLUME_DB_MIN,
  soundOf,
  type ClipSound,
} from "@/modules/project";
import { setSound } from "./audio.commands";
import type { KeyedSound } from "./audio.types";

/** The values of a clip's sound that can be keyed, by the part of `ClipSound` they are. */
const KEYED: readonly KeyedSound[] = [
  {
    key: "volumeDb",
    label: "Volume",
    min: VOLUME_DB_MIN,
    max: VOLUME_DB_MAX,
    display: { unit: "dB" },
  },
  { key: "pan", label: "Pan", min: -1, max: 1, display: { scale: 100, sides: PAN_SIDES } },
];

/** Volume and pan of clips on audio tracks (not placed compositions), as keyable fields. The keys sit on the sound clip. */
export const audioKeys = defineKeyTarget({
  id: "audio.keys",
  fields(clip, track) {
    // A composition placed in a track is mixed from its own clips; export has no envelope for it.
    if (track.kind !== "audio" || clip.compositionRef !== undefined) return [];
    return KEYED.map(({ key, label, min, max, display }) =>
      keyField.number({
        path: `sound.${key}`,
        label,
        section: "Sound",
        shared: true,
        range: { min, max },
        // A fade is expected to be even.
        firstEase: "linear",
        display,
        read: (clip) => soundOf(clip)[key],
        commitStatic: (run, ownerId, value) =>
          run.execute(setSound, {
            clipIds: [ownerId],
            patch: { [key]: value } as Partial<Pick<ClipSound, "volumeDb" | "pan">>,
          }),
      }),
    );
  },
});
