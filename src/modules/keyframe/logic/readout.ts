// What the readout says of a grip while it is pulled: read from the curve as the edit leaves it.
import { formatTimecode } from "@/core";
import type { ShownCurve } from "../keyframe.graph.types";
import type { GraphEdit, HandleSpot } from "../keyframe.grips.types";
import { previewEdit } from "./edits";
import { formatValue } from "./format";
import { handleTime } from "./handles";
import { graphNumber } from "./progress";
import { sideHandle } from "./slopes";

/** The curve after the edit, and the place of one of its keys. */
function edited(curve: ShownCurve, keyId: string, edit: GraphEdit) {
  const { track } = previewEdit([curve], edit)[0]!;
  return { track, index: track.keys.findIndex(({ id }) => id === keyId) };
}

/** A time on the timeline and what is there: "00:02.20   520 px". */
const line = (time: number, value?: string) =>
  [formatTimecode(time), ...(value === undefined ? [] : [value])].join("   ");

/** Where a key is, and its value when that is a number: any other only moves in time. */
export function keySays(curve: ShownCurve, keyId: string, edit: GraphEdit): string | undefined {
  const { owner, field } = curve;
  const { track, index } = edited(curve, keyId, edit);
  if (index < 0) return undefined;
  const value =
    field.blend === "number" ? formatValue(graphNumber(track, index), field) : undefined;
  return line(owner.toTimeline(track.keys[index]!.t), value);
}

/** Where a handle ends, and the value there, or how far along the way between its two keys. */
export function handleSays({ curve, ref, at }: HandleSpot, edit: GraphEdit): string | undefined {
  const { owner, field } = curve;
  const { track, index } = edited(curve, ref.keyId, edit);
  const now = index < 0 ? undefined : sideHandle(owner, track, index, at.side);
  if (!now?.handles) return undefined;
  const value = graphNumber(track, index) + now.handles[at.side].v;
  return line(
    handleTime(owner, track, now.left, now.handles[at.side].x),
    field.blend === "number"
      ? formatValue(value, field)
      : `${Math.round((value - now.left) * 100)} %`,
  );
}
