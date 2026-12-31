/** The declarations of angles and offsets, shared by the groups that place a clip. */
import { prop } from "@/modules/element";
import { transformConfig } from "./transform.config";

const { offset, rotation } = transformConfig;

/** An angle in degrees with a slider; keyed past its range it goes on by whole turns. */
export const angleProp = (label?: string) =>
  prop.number({
    min: -rotation.max,
    max: rotation.max,
    wrap: rotation.fullTurn,
    unit: "°",
    control: "slider",
    ui: { min: -rotation.slider, max: rotation.slider, step: rotation.sliderStep },
    ...(label !== undefined && { label }),
  });

/** A distance in output pixels, either way. */
export const offsetProp = (label: string) =>
  prop.number({ min: -offset.max, max: offset.max, unit: "px", label });
