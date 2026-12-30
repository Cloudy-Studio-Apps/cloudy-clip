// What a press on keys of the graph, or on the line between two, selects, and what letting go of it does.
import type { KeyRef } from "@/modules/animation";
import type { GripPanel } from "../../keyframe.grips.types";
import { hasAll, rowId, toggled } from "../../logic/picking";

/**
 * Selects the keys, unless all of them are selected already: then what is selected stays, to be dragged
 * together. An additive press changes the selection by `add` and drags nothing. The row is highlighted
 * only when everything selected is on it: highlighting it takes other curves that aren't pinned off the
 * graph, and with them their selected keys.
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
  const alone = next.every(({ ownerId, path }) => rowId(ownerId, path) === row);
  view.setState({ selection: next, ...(alone && { primary: row }) });
  return !additive;
}

/** Leaves only these keys selected, and highlights their row. */
export function clickKeys({ view }: GripPanel, row: string, refs: readonly KeyRef[]): void {
  if (view.getState().selection.length <= refs.length) return;
  view.setState({ primary: row, selection: refs.slice() });
}
