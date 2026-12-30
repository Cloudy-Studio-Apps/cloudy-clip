// What the readout says of a grip while it is pulled: read from the curve as the edit leaves it.
import { formatTimecode } from "@/core";
import { graphNumber, sideHandle } from "@/modules/animation";
import { cornerOf, type KeyTrack } from "@/modules/project";
import type { ShownCurve } from "../keyframe.graph.types";
import type { CornerSpot, GraphEdit, HandleSpot, KnobSpot } from "../keyframe.grips.types";
import { previewEdit } from "./edits";
import { formatValue, momentText, readoutText } from "./format";
import { handleTime } from "./handles";
import { refId } from "./picking";
import { easeNumbers } from "./value";

/** The curve after the edit, and the place of one of its keys. */
function edited(curve: ShownCurve, keyId: string, edit: GraphEdit) {
  const { track } = previewEdit([curve], edit)[0]!;
  return { track, index: track.keys.findIndex(({ id }) => id === keyId) };
}

/** The value of the key at `i`, where a drag up or down changes it. */
const valueSays = ({ field, view }: ShownCurve, track: KeyTrack, i: number): string | undefined =>
  view.dragsValue && field.blend === "number"
    ? formatValue(graphNumber(track, i), field)
    : undefined;

/** Where a key is, and its value when that is what a drag changes: any other only moves in time. */
export function keySays(curve: ShownCurve, keyId: string, edit: GraphEdit): string | undefined {
  const { track, index } = edited(curve, keyId, edit);
  if (index < 0) return undefined;
  return momentText(curve.owner.toTimeline(track.keys[index]!.t), valueSays(curve, track, index));
}

/** When a corner's curve jumps, and the value of the level it is on. */
export function cornerSays(
  { curve, ref, index: was, level }: CornerSpot,
  edit: GraphEdit,
): string | undefined {
  const { track, index } = edited(curve, ref.keyId, edit);
  const corner = cornerOf(track.keys[index]?.ease);
  if (corner === undefined) return undefined;
  const time = formatTimecode(handleTime(curve.owner, track, index, corner));
  const value = valueSays(curve, track, index + level - was);
  return readoutText(`jumps at ${time}`, ...(value === undefined ? [] : [value]));
}

/** The numbers of the curve a knob shapes: "Bounces 4 · Settle 3.2". */
export function knobSays({ ref }: KnobSpot, { eases }: GraphEdit): string | undefined {
  const ease = eases.get(refId(ref));
  return (
    ease &&
    easeNumbers(ease)
      .map(({ label, value }) => `${label} ${value}`)
      .join(" · ")
  );
}

/** Where a handle is, as its view says it. */
export function handleSays({ curve, ref, at }: HandleSpot, edit: GraphEdit): string | undefined {
  const { track, index } = edited(curve, ref.keyId, edit);
  const now = index < 0 ? undefined : sideHandle(curve.owner, track, index, at.side);
  if (!now?.handles) return undefined;
  return curve.view.handleSays({ ...curve, track }, now, graphNumber(track, index));
}
