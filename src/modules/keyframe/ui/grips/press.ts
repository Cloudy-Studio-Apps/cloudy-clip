// What a press on keys of the graph, or on the line between two, selects, and what letting go of it does.
import type { KeyRef } from "@/modules/animation";
import type { GripPanel } from "../../keyframe.grips.types";
import { hasAll, toggled } from "../../logic/picking";

/**
 * Highlights the row and selects the keys, unless all of them are selected already: then what is selected
 * stays, to be dragged together. An additive press changes the selection by `add` and drags nothing.
 */
export function pressKeys(
  { view }: GripPanel,
  row: string,
  refs: readonly KeyRef[],
  additive: boolean,
  add = toggled,
): boolean {
  const { selection } = view.getState();
  const next = additive ? add(selection, refs) : hasAll(selection, refs) ? selection : refs.slice();
  view.setState({ primary: row, selection: next });
  return !additive;
}

/** Leaves only these keys selected. */
export function clickKeys({ view }: GripPanel, refs: readonly KeyRef[]): void {
  if (view.getState().selection.length > refs.length) view.setState({ selection: refs.slice() });
}
