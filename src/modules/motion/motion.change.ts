/** Works out a clip's motion after a change, for `motion.set` and for a view that shows it live. */
import type { Micros } from "@/core";
import {
  clipMotionSchema,
  formatOf,
  presetEase,
  projectConfig,
  type Clip,
  type ClipMotion,
  type EdgeBlock,
  type KeyEase,
  type LoopBlock,
  type MotionPart,
  type ProjectFormat,
  type ProjectState,
} from "@/modules/project";
import { channelsOf } from "./logic/block";
import { withoutHeld } from "./logic/held";
import { withPart } from "./logic/sides";
import { checkFields, invalidOptions, requireBlock, requirePreset } from "./motion.guards";
import type {
  Block,
  Changes,
  MotionChange,
  MotionPresetDefinition,
  MotionPresets,
} from "./motion.types";

/** `base` with the values given; null takes one away. */
function patched<T extends object>(base: T, changes: Changes<T>): T {
  const given = Object.entries({ ...base, ...definedOnly(changes) });
  return Object.fromEntries(given.filter(([, value]) => value !== null)) as T;
}

const definedOnly = (values: object) =>
  Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined));

/** A part as a preset starts it, with no wait. */
export function freshBlock(
  preset: MotionPresetDefinition,
  part: MotionPart,
  format: ProjectFormat,
): Block {
  const options = preset.defaults(format);
  const block = {
    preset: preset.id,
    duration: preset.duration,
    delay: 0,
    options,
    channels: channelsOf(preset, part, options),
  };
  if (part === "loop") return block as LoopBlock;
  return { ...block, ease: ownEase(preset, part) } as EdgeBlock;
}

/** The curve a preset comes with as an In or an Out. */
export const ownEase = (preset: MotionPresetDefinition, part: "in" | "out"): KeyEase =>
  preset.ease?.[part] ?? presetEase(projectConfig.ease.first)!;

/** The block with other options and other things added, its channels written again. */
function rewritten(api: MotionPresets, block: Block, change: MotionChange): Block {
  const { part } = change;
  const preset = requirePreset(api, block.preset, part);
  const given = api.optionsSchema(preset).safeParse(change.options ?? {});
  if (!given.success) throw invalidOptions(preset.name, given.error.issues[0]!);
  const options = { ...block.options, ...definedOnly(given.data) };
  const had = ("add" in block && block.add) || {};
  const add = change.add === null ? {} : patched(had, change.add ?? {});
  return patched(block as EdgeBlock, {
    options,
    add: Object.keys(add).length > 0 ? add : null,
    channels: channelsOf(preset, part, options, add) as EdgeBlock["channels"],
  });
}

/**
 * The delay of a Loop that started before its clip (the right half of a cut), after a change: the clip
 * starts as far into the same turn, and with a new count of turns that one is the first. Cut in the rest,
 * there is no turn to go on with: the count starts at the next one.
 */
function carriedDelay(before: LoopBlock, after: LoopBlock, counted: boolean): Micros {
  if (after.delay >= 0) return after.delay;
  const turn = after.duration + (after.rest ?? 0);
  const delay = Math.round((after.delay * turn) / (before.duration + (before.rest ?? 0)));
  if (!counted) return delay || 0;
  const into = delay % turn;
  // `|| 0`: of a negative number it can be -0.
  return (-into >= after.duration ? into + turn : into) || 0;
}

/** The clip's motion after a change, or undefined for none; see `MotionPresets.changed`. */
export function changedMotion(
  api: MotionPresets,
  state: ProjectState,
  saved: Clip,
  change: MotionChange,
): ClipMotion | undefined {
  checkFields(change);
  const clip = withoutHeld(saved);
  const { part, preset, options, add, duration, delay, ease, blur, origin, rest, times } = change;
  if (preset === null) return withPart(clip, part, undefined);
  const base =
    preset === undefined
      ? requireBlock(clip, part)
      : {
          ...freshBlock(requirePreset(api, preset, part), part, formatOf(state, clip)),
          // Under 0 it is the right half of a cut Loop, whose turns are the old preset's.
          delay: Math.max(0, clip.motion?.[part]?.delay ?? 0),
        };
  const own =
    duration === null || ease === null ? requirePreset(api, base.preset, part) : undefined;
  let block = patched(base as EdgeBlock & LoopBlock, {
    duration: duration === null ? own!.duration : duration,
    delay,
    ease: ease === null ? ownEase(own!, part as "in" | "out") : ease,
    blur,
    origin,
    rest,
    times,
  }) as Block;
  if (part === "loop") {
    const delayed = carriedDelay(base as LoopBlock, block as LoopBlock, typeof times === "number");
    block = { ...block, delay: delayed };
  }
  if (preset !== undefined || options || add !== undefined) block = rewritten(api, block, change);
  // What an addon's preset makes, or a curve that needs two keys, is refused like a wrong option.
  const checked = clipMotionSchema.safeParse({ [part]: block });
  if (!checked.success) throw invalidOptions(block.preset, checked.error.issues[0]!);
  // A new preset, length or wait is about the whole part: a piece of a cut one is whole again.
  const whole = preset !== undefined || duration !== undefined || delay !== undefined;
  return whole ? withPart(clip, part, block) : { ...clip.motion, [part]: block };
}
