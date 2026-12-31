/** Works out a clip's animations after a change, for the commands and for a view that shows it live. */
import { patched } from "@/core";
import type { Clip } from "@/modules/project";
import { textAnimationsSchema, type TextAnimation } from "@/modules/text";
import {
  checkCount,
  checkValues,
  invalidValue,
  requirePreset,
  requireWhen,
} from "./kinetic.guards";
import { kineticConfig } from "./kinetic.config";
import type { AnimationChange, KineticApi } from "./kinetic.types";
import { animationFrom, lengthOf, wordsOf } from "./logic/make";

type Presets = Pick<KineticApi, "find">;
type Change<Op extends AnimationChange["op"]> = Extract<AnimationChange, { op: Op }>;
type Values = Omit<Change<"change">, "op" | "id" | "preset" | "when">;

/** A clip's stored animations; a missing list is empty. */
export const animationsOf = (clip: Clip): readonly TextAnimation[] =>
  (clip.props.animations as TextAnimation[] | undefined) ?? [];

/**
 * The animation with the values given, checked. `fresh` says it was just made from its preset, so its
 * length follows the unit, order and overlap asked for.
 */
function withValues(
  api: Presets,
  clip: Clip,
  base: TextAnimation,
  { by, order, overlap, duration, delay, ease, on, rest }: Values,
  fresh: boolean,
): TextAnimation {
  checkValues(base.when, { ease, rest });
  const own = () => requirePreset(api, base.preset);
  let block = patched(base as TextAnimation & { rest?: number }, {
    by,
    order,
    overlap,
    delay,
    rest,
    off: on === undefined ? undefined : on ? null : true,
  }) as TextAnimation;
  const measured = duration === null || (fresh && duration === undefined);
  const length = measured ? lengthOf(block, own().each, wordsOf(clip)) : duration!;
  if (length !== undefined) block = { ...block, duration: length };
  if (ease !== undefined && block.when !== "loop") {
    block = { ...block, ease: ease ?? own().edge!.ease[kineticConfig.sides[block.when]] };
  }
  const checked = textAnimationsSchema.safeParse([block]);
  if (!checked.success) throw invalidValue(checked.error.issues[0]!);
  return block;
}

function added(api: Presets, clip: Clip, { id, preset, when, ...values }: Change<"add">) {
  const found = requirePreset(api, preset);
  requireWhen(found, when);
  const base = animationFrom(found, when, id, wordsOf(clip));
  const list = [...animationsOf(clip), withValues(api, clip, base, values, true)];
  checkCount(clip.id, list);
  return list;
}

function changed(api: Presets, clip: Clip, { id, preset, when, ...values }: Change<"change">) {
  const list = animationsOf(clip);
  const current = list.find((animation) => animation.id === id);
  if (!current) return list;
  const presetId = preset ?? current.preset;
  const time = when ?? current.when;
  // Another preset or time to play at starts it over; only its id and wait stay.
  const over = presetId !== current.preset || time !== current.when;
  let base = current;
  if (over) {
    const found = requirePreset(api, presetId);
    requireWhen(found, time);
    base = { ...animationFrom(found, time, id, wordsOf(clip)), delay: Math.max(0, current.delay) };
  } else if (preset !== undefined) {
    requirePreset(api, preset);
  }
  let next = withValues(api, clip, base, values, over);
  // These are about the whole animation: a piece of a cut one is whole again.
  const whole = [preset, when, values.duration, values.delay].some((v) => v !== undefined);
  if (whole && next.when !== "loop") next = patched(next, { cut: null });
  return list.map((animation) => (animation === current ? next : animation));
}

function removed(_api: Presets, clip: Clip, { ids }: Change<"remove">) {
  return ids ? animationsOf(clip).filter(({ id }) => !ids.includes(id)) : [];
}

const CHANGES: {
  [Op in AnimationChange["op"]]: (
    api: Presets,
    clip: Clip,
    change: Change<Op>,
  ) => readonly TextAnimation[];
} = { add: added, change: changed, remove: removed };

/**
 * A clip's animations after one is added, changed or removed, as the commands store them; a clip
 * without the one to change keeps its list. Saves nothing and makes no ids. Throws a `kinetic.*`
 * failure for what can't be done.
 */
export function changedAnimations<Op extends AnimationChange["op"]>(
  api: Presets,
  clip: Clip,
  change: Change<Op> & { op: Op },
): readonly TextAnimation[] {
  return CHANGES[change.op](api, clip, change);
}
