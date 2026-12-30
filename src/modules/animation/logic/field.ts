import type {
  ColorKeyField,
  MixKeyField,
  NumberFieldOptions,
  NumberKeyField,
  PaintKeyField,
  StepKeyField,
} from "../animation.types";

/**
 * Makes a complete field from what is particular to it, one function per kind of value: `number`
 * takes `range`, `wrap` and `display`, `step` takes `values` and `labels` (none means true or
 * false), and `mix` needs the `schema` of its data.
 */
export const keyField = {
  number: ({ range, ...field }: NumberFieldOptions): NumberKeyField => ({
    ...field,
    blend: "number",
    min: range?.min,
    max: range?.max,
  }),
  color: (field: Omit<ColorKeyField, "blend">): ColorKeyField => ({ ...field, blend: "color" }),
  paint: (field: Omit<PaintKeyField, "blend">): PaintKeyField => ({ ...field, blend: "paint" }),
  step: (field: Omit<StepKeyField, "blend">): StepKeyField => ({ ...field, blend: "step" }),
  mix: (field: Omit<MixKeyField, "blend">): MixKeyField => ({ ...field, blend: "mix" }),
};
