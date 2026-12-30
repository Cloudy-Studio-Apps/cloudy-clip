// Knobs on the parts the strip would change: where one can sit, and the one that shapes a Spring or
// Steps: where it shows and what pulling it gives.
import { graphNumber } from "@/modules/animation";
import { kindOf, type KeyEase } from "@/modules/project";
import { timeToPx } from "@/modules/timeline";
import { keyframeConfig } from "../keyframe.config";
import type { ShownCurve } from "../keyframe.graph.types";
import type { GraphEdit, GripMove, GripScene, KnobSpot, Spot } from "../keyframe.grips.types";
import { easeEdit } from "./edits";
import { curveRef, keySpots, timeAt } from "./graph";
import { handleTime, shareAt } from "./handles";
import { refId } from "./picking";
import { graphValue } from "./progress";
import { rowSegments } from "./segments";

/** How far right a share of the time after the key at `index` is on the plane, in px. */
export const shareX = (
  { owner, track }: ShownCurve,
  index: number,
  share: number,
  { pxPerSecond, scrollLeft }: GripScene,
) => timeToPx(handleTime(owner, track, index, share), pxPerSecond) - scrollLeft;

/**
 * The spots `spotsOn` gives for the curve of each part the strip would change. None where its knob would
 * touch a key of its curve, which stays the one to grab.
 */
export function partSpots<S extends Spot>(
  scene: GripScene,
  spotsOn: (part: Pick<KnobSpot, "ref" | "curve" | "index">, ease: KeyEase) => readonly S[],
): S[] {
  const { handleRadius, keyRadius, keyOutline } = keyframeConfig.graph;
  const touching = handleRadius + keyRadius + keyOutline;
  return scene.curves.flatMap((curve) => {
    const { owner, path, track } = curve;
    const picked = rowSegments({ ownerId: owner.id, path }, track, scene.selection);
    const spots = track.keys.flatMap(({ id, ease }, index) =>
      ease && picked.has(id) ? spotsOn({ ref: curveRef(curve, index), curve, index }, ease) : [],
    );
    if (spots.length === 0) return [];
    const keys = keySpots({ ...scene, curves: [curve] });
    return spots.filter(({ x, y }) => !keys.some((k) => Math.hypot(k.x - x, k.y - y) < touching));
  });
}

/**
 * How far a pull takes a knob each way: what is past the dead zone, so it starts from nothing and a drift of
 * the hand is none. Shift keeps the larger of the two.
 */
export function knobMove({ dx, dy, shift }: GripMove): Pick<GripMove, "dx" | "dy"> {
  const past = (pulled: number) =>
    Math.sign(pulled) * Math.max(0, Math.abs(pulled) - keyframeConfig.graph.knobDeadZone);
  const sideways = Math.abs(dx) >= Math.abs(dy);
  return { dx: shift && !sideways ? 0 : past(dx), dy: shift && sideways ? 0 : past(dy) };
}

/** The knob of each part whose curve has one, on the line as it is drawn there. None in Speed. */
export function knobSpots(scene: GripScene): KnobSpot[] {
  return partSpots(scene, (part, ease): KnobSpot[] => {
    const { curve, index, ref } = part;
    const at = kindOf(ease).knob?.at(ease);
    if (!at || !curve.view.dragsValue) return [];
    const { keys } = curve.track;
    const from = keys[index]!.t;
    // Rounded up, so a step is read after its jump.
    const height = graphValue(curve.track, Math.ceil(from + at.u * (keys[index + 1]!.t - from)));
    if (height === undefined) return [];
    const [x, y] = [shareX(curve, index, at.u, scene), curve.scale.toY(height)];
    return [{ ...part, id: `${refId(ref)}|knob`, x, y }];
  });
}

/**
 * What a pull of a knob gives: its curve with the knob brought near the pointer (`knobMove`). Up and down counts only
 * where the value is a number that changes. It is measured from the curve's own height, which a field's
 * limit can keep the line under.
 */
export function pullKnob(
  { x, y, ref, curve, index }: KnobSpot,
  scene: GripScene,
  move: GripMove,
): GraphEdit | undefined {
  const { dx, dy } = knobMove(move);
  const { owner, track, scale } = curve;
  const { ease } = track.keys[index]!;
  const knob = ease && kindOf(ease).knob;
  const at = knob?.at(ease!);
  if (!at) return undefined;
  const change =
    track.blend === "number" ? graphNumber(track, index + 1) - graphNumber(track, index) : 0;
  // Not pulled that way it is exactly where it was, and so is its number.
  const u = dx === 0 ? at.u : shareAt(owner, track, index, timeAt(scene, x + dx));
  const p = change === 0 ? undefined : at.p + (scale.toValue(y + dy) - scale.toValue(y)) / change;
  return easeEdit(new Map([[refId(ref), knob!.pull(ease!, { u, p })]]));
}
