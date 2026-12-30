/** What presets share: a direction, factors shown in %, and the curves of an In and its Out. */
import { prop } from "@/modules/element";
import { presetEase, type EasePresetId, type EdgeChannel } from "@/modules/project";
import { motionConfig } from "../motion.config";

const { directions, factors, leaves } = motionConfig;
type Direction = keyof typeof directions;

/** Where the clip comes from, or goes to. */
export const direction = prop.enum(Object.keys(directions) as [Direction, ...Direction[]], {
  label: "Direction",
  control: motionConfig.directionControl,
  labels: Object.fromEntries(Object.entries(directions).map(([id, { label }]) => [id, label])),
});

const factor = (name: keyof typeof factors, label: string) =>
  prop.number({
    ...factors[name],
    control: "slider",
    display: { scale: 100, unit: "%" },
    label,
  });

/** How far it goes: 1 is the preset's own distance. */
export const distance = factor("distance", "Distance");

/** How strong it is: 1 is the preset's own size. */
export const amount = factor("amount", "Strength");

/** The curve an In arrives with, and that one's pair for the Out. */
export function pairOf(ease: EasePresetId) {
  const pairs: Partial<Record<EasePresetId, EasePresetId>> = leaves;
  return { in: presetEase(ease)!, out: presetEase(pairs[ease] ?? leaves.otherwise)! };
}

/** Fading, opaque already at `by` of the way. */
export const faded = (by?: number): EdgeChannel => ({
  field: "opacity",
  away: 0,
  ...(by && { by }),
});
