import { defaultControl, labelOf, type PropertyTree, type PropType } from "@/modules/element";
import type { OptionField } from "../inspector.types";

/** The options that are shown, in declaration order, each with the control that edits it. */
export function optionFields(
  properties: PropertyTree,
  propType: (name: string) => PropType | undefined,
): OptionField[] {
  return Object.entries(properties)
    .filter(([, spec]) => !spec.hidden)
    .map(([name, spec]) => ({
      name,
      spec,
      label: spec.label ?? labelOf(name),
      control: defaultControl(spec, spec.type ? propType(spec.type) : undefined),
    }));
}
