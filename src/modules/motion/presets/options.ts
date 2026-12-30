/** The options presets share: a direction, and factors shown in %. */
import { prop } from "@/modules/element";
import { motionConfig } from "../motion.config";

const { directions, factors } = motionConfig;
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
