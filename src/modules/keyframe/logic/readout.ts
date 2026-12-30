// What the readout says of a grip while it is pulled: read from the curve as the edit leaves it.
import type { ShownCurve } from "../keyframe.graph.types";
import type { GraphEdit, HandleSpot } from "../keyframe.grips.types";
import { previewEdit } from "./edits";
import { formatValue, momentText } from "./format";
import { graphNumber } from "./progress";
import { sideHandle } from "./slopes";

/** The curve after the edit, and the place of one of its keys. */
function edited(curve: ShownCurve, keyId: string, edit: GraphEdit) {
  const { track } = previewEdit([curve], edit)[0]!;
  return { track, index: track.keys.findIndex(({ id }) => id === keyId) };
}

/** Where a key is, and its value when that is what a drag changes: any other only moves in time. */
export function keySays(curve: ShownCurve, keyId: string, edit: GraphEdit): string | undefined {
  const { owner, field, view } = curve;
  const { track, index } = edited(curve, keyId, edit);
  if (index < 0) return undefined;
  const value =
    view.dragsValue && field.blend === "number"
      ? formatValue(graphNumber(track, index), field)
      : undefined;
  return momentText(owner.toTimeline(track.keys[index]!.t), value);
}

/** Where a handle is, as its view says it. */
export function handleSays({ curve, ref, at }: HandleSpot, edit: GraphEdit): string | undefined {
  const { track, index } = edited(curve, ref.keyId, edit);
  const now = index < 0 ? undefined : sideHandle(curve.owner, track, index, at.side);
  if (!now?.handles) return undefined;
  return curve.view.handleSays({ ...curve, track }, now, graphNumber(track, index));
}
