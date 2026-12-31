/** Every preset: the module's own and an addon's, and the transitions that work on one clip alone. */
import type { PointReader } from "@/core";
import { projectConfig, type EasePresetId } from "@/modules/project";
import { transitionPresets, type TransitionPresetDefinition } from "@/modules/transition";
import { motionConfig } from "./motion.config";
import { motionPresets } from "./motion.points";
import type { MotionPresetDefinition } from "./motion.types";
import { effectPresets } from "./presets/effects";
import { loopPresets } from "./presets/loops";
import { movePresets } from "./presets/moves";
import { pairOf } from "./presets/options";
import { turnPresets } from "./presets/turns";

const { duration, still, categories, curve } = motionConfig.transitions;

/** The presets this module contributes. */
export const builtInPresets = [...movePresets, ...loopPresets, ...turnPresets, ...effectPresets];

/** Without the option that is the part's curve here. */
const withoutCurve = <T>(values: Record<string, T>): Record<string, T> =>
  Object.fromEntries(Object.entries(values).filter(([name]) => !(name in curve)));

/** A transition as a way to enter and leave: its own options and drawing, with the part's curve for its own. */
function asMotion(transition: TransitionPresetDefinition): MotionPresetDefinition {
  const { id, name, family, category, properties, defaults, mix, alone } = transition;
  const { ease = "linear" } = defaults(projectConfig.format);
  return {
    id,
    name: alone?.name ?? family ?? name,
    category: categories[category] ?? categories.otherwise!,
    parts: ["in", "out"],
    properties: withoutCurve(properties),
    defaults: (format) => withoutCurve(defaults(format)),
    duration,
    still,
    ease: pairOf(ease as EasePresetId),
    reach: alone?.reach && ((_, clip) => alone.reach!(clip)),
    mix: (ctx, a, b, progress, options, env) =>
      mix(ctx, a, b, alone?.cuts ? (1 + progress) / 2 : progress, { ...options, ...curve }, env),
  };
}

const KINDS = Object.keys(motionConfig.categories);
const rank = ({ category }: MotionPresetDefinition) =>
  KINDS.includes(category) ? KINDS.indexOf(category) : KINDS.length;

/**
 * Reads all the presets, by category and then as they were contributed; the same list until a contribution
 * comes or goes. A transition with the id of a preset is left out.
 */
export function createPresetList(points: PointReader): () => readonly MotionPresetDefinition[] {
  let own: readonly MotionPresetDefinition[] | undefined;
  let transitions: readonly TransitionPresetDefinition[] | undefined;
  let all: readonly MotionPresetDefinition[] = [];
  return () => {
    const nextOwn = points.get(motionPresets);
    const nextTransitions = points.get(transitionPresets);
    if (nextOwn !== own || nextTransitions !== transitions) {
      own = nextOwn;
      transitions = nextTransitions;
      const taken = new Set(own.map(({ id }) => id));
      const alone = transitions.filter((one) => one.alone && !taken.has(one.id)).map(asMotion);
      all = [...own, ...alone].sort((a, b) => rank(a) - rank(b));
    }
    return all;
  };
}
