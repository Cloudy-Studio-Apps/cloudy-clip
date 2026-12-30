import { defineSharedGroup, prop } from "@/modules/element";
import { IDENTITY_TRANSFORM, normalizeRotation } from "@/modules/project";
import { transformConfig } from "./transform.config";

const { offset, scale, stretch, pivot, rotation } = transformConfig;
const percent = { scale: 100, unit: "%" } as const;
const pixels = { min: -offset.max, max: offset.max, unit: "px" } as const;
const stretchRange = {
  min: -stretch.max,
  max: stretch.max,
  control: "slider",
  ui: { min: -stretch.slider, max: stretch.slider, step: stretch.step },
  display: percent,
} as const;
const pivotRange = { min: -pivot.max, max: pivot.max, display: percent } as const;

/**
 * Where a picture sits in the frame, the After Effects way: its pivot sits at `x`, `y` from the
 * frame's center (output px, y down); scale (1 = fitted), stretch (`scaleX`, `scaleY`, negative
 * flips) and clockwise rotation happen about the pivot (`pivotX`, `pivotY`, fractions of the
 * picture from its center). Stored at `clip.transform`; missing means fitted and centered. Only for
 * clips on video tracks.
 */
export const transformGroup = defineSharedGroup({
  id: "transform",
  key: "transform",
  label: "Transform",
  order: 900,
  properties: {
    x: prop.number({ ...pixels, label: "X" }),
    y: prop.number({ ...pixels, label: "Y" }),
    scale: prop.number({
      // A drag stops before; keys go down to nothing, as motion does.
      min: 0,
      max: scale.max,
      control: "slider",
      ui: { min: scale.min, max: scale.slider, step: scale.step },
      display: percent,
    }),
    scaleX: prop.number({ ...stretchRange, label: "Width" }),
    scaleY: prop.number({ ...stretchRange, label: "Height" }),
    rotation: prop.number({
      min: -rotation.max,
      max: rotation.max,
      wrap: rotation.fullTurn,
      unit: "°",
      control: "slider",
      ui: { min: -rotation.slider, max: rotation.slider, step: rotation.sliderStep },
    }),
    pivotX: prop.number({ ...pivotRange, label: "X" }),
    pivotY: prop.number({ ...pivotRange, label: "Y" }),
  },
  defaults: () => ({ ...IDENTITY_TRANSFORM }),
  normalize: (value) => ({ ...value, rotation: normalizeRotation(Number(value.rotation)) }),
  appliesTo: (_clip, track) => track.kind === "video",
  layout: {
    title: "Transform",
    order: 900,
    tab: "video",
    items: [
      { row: ["x", "y"], label: "Position" },
      "scale",
      { row: ["scaleX", "scaleY"], label: "Stretch" },
      "rotation",
      { row: ["pivotX", "pivotY"], label: "Pivot" },
      { command: "transform.flip", control: "choices", label: "Flip" },
    ],
  },
});
