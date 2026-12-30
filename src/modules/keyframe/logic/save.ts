import { deepEqual } from "@/core";
import type { ListedCurve, PickedCurve } from "../keyframe.types";

/** Why the picked curve can't be saved, in words for the button's tooltip; undefined when it can. */
export function saveBlock(
  { segments, ease }: PickedCurve,
  list: readonly ListedCurve[],
): string | undefined {
  if (segments.length === 0) return "Click the line between two keys first";
  if (!ease) return "The picked lines have different curves";
  const listed = list.find((curve) => deepEqual(curve.ease, ease));
  if (listed) return `This is ${listed.label} already: change it first`;
  if (ease.kind === "value") return "This curve only fits this value, so it can't be saved";
  return undefined;
}
