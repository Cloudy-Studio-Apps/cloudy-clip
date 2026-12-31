/** The failures of the kinetic commands. */
import { CommandFailure } from "@/core";
import type { Clip, ClipId, ProjectState } from "@/modules/project";
import { textConfig, type TextWhen } from "@/modules/text";
import type { KineticApi, TextAnimationPreset } from "./kinetic.types";
import { playsAt } from "./logic/make";

const { most } = textConfig.animations;

/** The clips with these ids, each once, or `kinetic.clip_not_found` or `kinetic.not_text`. */
export function requireClips(
  api: Pick<KineticApi, "supported">,
  state: ProjectState,
  clipIds: readonly ClipId[],
): Clip[] {
  return [...new Set(clipIds)].map((clipId) => {
    const clip = state.clips[clipId];
    if (!clip)
      throw new CommandFailure("kinetic.clip_not_found", `No clip "${clipId}"`, { clipId });
    if (!api.supported(clip)) {
      throw new CommandFailure(
        "kinetic.not_text",
        `Clip "${clipId}" isn't a text clip: only those have text animations`,
        { clipId },
      );
    }
    return clip;
  });
}

/** The preset with this id, or `kinetic.unknown_preset`. */
export function requirePreset(api: Pick<KineticApi, "find">, id: string): TextAnimationPreset {
  const preset = api.find(id);
  if (preset) return preset;
  throw new CommandFailure(
    "kinetic.unknown_preset",
    `No text animation "${id}": kinetic_list_presets lists them`,
    { preset: id },
  );
}

const wrongWhen = (message: string) => new CommandFailure("kinetic.wrong_when", message);

/** Fails with `kinetic.wrong_when` when a preset can't play then. */
export function requireWhen(preset: TextAnimationPreset, when: TextWhen): void {
  if (playsAt(preset, when)) return;
  throw wrongWhen(`"${preset.id}" can't be a ${when} animation`);
}

/** Fails with `kinetic.wrong_when` when a value isn't one an animation of this time to play at has. */
export function checkValues(when: TextWhen, values: { ease?: unknown; rest?: unknown }): void {
  const [name, value] = when === "loop" ? ["ease", values.ease] : ["rest", values.rest];
  if (value !== undefined) throw wrongWhen(`A ${when} animation doesn't take "${name}"`);
}

/** Fails with `kinetic.too_many` when a list is longer than a text can have. */
export function checkCount(clipId: ClipId, list: readonly unknown[]): void {
  if (list.length > most) {
    throw new CommandFailure("kinetic.too_many", `A text can have ${most} animations at most`, {
      clipId,
    });
  }
}

/** What an animation the schema refuses fails with. */
export const invalidValue = (issue: { path: PropertyKey[]; message: string }) =>
  new CommandFailure("kinetic.invalid_value", `${issue.path.slice(1).join(".")}: ${issue.message}`);

/** What an id that no clip has fails with. */
export const notFound = () => new CommandFailure("kinetic.not_found", "No clip has that animation");
