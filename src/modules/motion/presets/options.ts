/** What presets share: a direction, factors shown in %, the shapes of a move and a loop, and the curves of an In and its Out. */
import { prop } from "@/modules/element";
import {
  presetEase,
  type EasePresetId,
  type EdgeChannel,
  type LoopChannel,
} from "@/modules/project";
import { motionConfig } from "../motion.config";

const { defaults, directions, factors, leaves, wave } = motionConfig;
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
export const faded = (by?: number): EdgeChannel<"opacity"> => ({
  field: "opacity",
  away: 0,
  ...(by && { by }),
});

/** What every move is, with the curve it arrives with; it leaves with that one's pair. */
export const move = (ease: EasePresetId) => ({
  category: "move",
  parts: ["in", "out"] as const,
  ease: pairOf(ease),
});

export const loop = { category: "move", parts: ["loop"] as const };
export const sized = {
  properties: { amount },
  defaults: () => ({ amount: defaults.amount }),
};
export const plain = { properties: {}, defaults: () => ({}) };

/** From `rest` to `top` and back, once a turn: a sine wave. */
export function bump<F extends string>(field: F, rest: number, top: number): LoopChannel<F> {
  return {
    field,
    points: [
      { at: 0, value: rest, ease: wave.between },
      { at: 0.5, value: top, ease: wave.between },
      { at: 1, value: rest },
    ],
  };
}

/** From rest to `size`, to the other side and back, `cycles` times a turn: a sine wave. */
export function swing<F extends string>(field: F, size: number, cycles = 1): LoopChannel<F> {
  const tops = Array.from({ length: cycles * 2 }, (_, i) => ({
    at: (i * 2 + 1) / (cycles * 4),
    value: i % 2 === 0 ? size : -size,
    ease: i === cycles * 2 - 1 ? wave.arrive : wave.between,
  }));
  return { field, points: [{ at: 0, value: 0, ease: wave.leave }, ...tops, { at: 1, value: 0 }] };
}
