import type { KeyField, KeyOwner } from "@/modules/animation";
import type { AddSection } from "../keyframe.types";

/** Whether the Add menu offers a field: it has no keys and isn't `quiet`. */
export const isAddable = (owner: KeyOwner, field: KeyField): boolean =>
  !field.quiet && !owner.animation[field.path];

/** What the Add menu offers of an owner, by section, in the fields' order. */
export function addable(owner: KeyOwner): AddSection[] {
  const sections = new Map<string, KeyField[]>();
  for (const field of owner.fields) {
    if (!isAddable(owner, field)) continue;
    const fields = sections.get(field.section);
    if (fields) fields.push(field);
    else sections.set(field.section, [field]);
  }
  return [...sections].map(([section, fields]) => ({ section, fields }));
}
