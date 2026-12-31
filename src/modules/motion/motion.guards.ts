import { CommandFailure } from "@/core";
import type {
  Clip,
  ClipId,
  EdgeBlock,
  LoopBlock,
  MotionPart,
  ProjectState,
} from "@/modules/project";
import { withoutHeld } from "./logic/held";
import { motionConfig } from "./motion.config";
import type { ConvertReason } from "./motion.convert.types";
import type { MotionChange, MotionPresetDefinition, MotionPresets } from "./motion.types";

/** The clips with these ids, each once, or `motion.clip_not_found` or `motion.unsupported`. */
export function requireClips(
  api: MotionPresets,
  state: ProjectState,
  clipIds: readonly ClipId[],
): Clip[] {
  return [...new Set(clipIds)].map((clipId) => {
    const clip = state.clips[clipId];
    if (!clip) throw new CommandFailure("motion.clip_not_found", `No clip "${clipId}"`, { clipId });
    if (!api.supported(state, clip)) {
      throw new CommandFailure(
        "motion.unsupported",
        `Clip "${clipId}" can't be animated: only clips with a picture, on video tracks, can`,
        { clipId },
      );
    }
    return clip;
  });
}

/** A 3D preset on a clip that can't turn in space. */
export const notInSpace = (clipId: ClipId) =>
  new CommandFailure(
    "motion.unsupported",
    `Clip "${clipId}" can't turn in space, so it can't have a 3D preset`,
    { clipId },
  );

const noPart = (part: MotionPart) =>
  new CommandFailure(
    "motion.no_part",
    `Nothing to change: there is no "${part}" yet, give a preset`,
  );

/** The clips that have this part, or `motion.no_part` when none has. */
export function requirePart(clips: readonly Clip[], part: MotionPart): Clip[] {
  const having = clips.filter((clip) => withoutHeld(clip).motion?.[part]);
  if (having.length === 0) throw noPart(part);
  return having;
}

/** A clip's block of a part, or `motion.no_part`. */
export function requireBlock(clip: Clip, part: MotionPart): EdgeBlock | LoopBlock {
  const block = clip.motion?.[part];
  if (!block) throw noPart(part);
  return block;
}

/** The preset with this id, for this part, or `motion.unknown_preset` or `motion.wrong_part`. */
export function requirePreset(
  api: MotionPresets,
  id: string,
  part: MotionPart,
): MotionPresetDefinition {
  const preset = api.find(id);
  if (!preset) {
    throw new CommandFailure(
      "motion.unknown_preset",
      `No motion preset "${id}": motion_list_presets lists them`,
      { preset: id },
    );
  }
  if (!preset.parts.includes(part)) {
    throw new CommandFailure(
      "motion.wrong_part",
      `"${id}" can only be ${preset.parts.join(" or ")}, not ${part}`,
      { preset: id, part },
    );
  }
  return preset;
}

const EDGE_ONLY = ["ease", "add", "blur", "origin"] as const;
const LOOP_ONLY = ["rest", "times"] as const;
/** What each part doesn't take. */
const REFUSED: Record<MotionPart, readonly (keyof MotionChange)[]> = {
  in: LOOP_ONLY,
  out: LOOP_ONLY,
  loop: EDGE_ONLY,
};

/** Fails with `motion.wrong_part` when a change names what its part doesn't have. */
export function checkFields(change: MotionChange): void {
  const { part } = change;
  const wrong = REFUSED[part].filter((name) => change[name] !== undefined);
  if (wrong.length > 0) {
    throw new CommandFailure("motion.wrong_part", `"${part}" doesn't take ${wrong.join(", ")}`, {
      part,
      fields: wrong,
    });
  }
}

/** What a value refused by a schema fails with. */
export const invalidOptions = (preset: string, issue: { path: PropertyKey[]; message: string }) =>
  new CommandFailure(
    "motion.invalid_options",
    `${preset}: ${issue.path.length > 0 ? `${issue.path.join(".")}: ` : ""}${issue.message}`,
    { preset },
  );

/** What a part that can't become keyframes fails with; `value` names the field it is about. */
export const notConvertible = (clipId: ClipId, reason: ConvertReason, value = "") =>
  new CommandFailure(
    "motion.not_convertible",
    motionConfig.convert.reasons[reason].replace("{value}", value),
    { clipId, reason },
  );

/** The same failure, saying which of several clips it is about. */
export const aboutClip = (error: unknown, name: string): unknown =>
  error instanceof CommandFailure
    ? new CommandFailure(error.code, `${name}: ${error.message}`, error.details)
    : error;
