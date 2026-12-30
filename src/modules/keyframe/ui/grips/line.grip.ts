import { keyframeConfig } from "../../keyframe.config";
import type { Grip, LineSpot } from "../../keyframe.grips.types";
import { levelAt, pullLevel } from "../../logic/corners";
import { pullKeys } from "../../logic/edits";
import { lineDistance, lineSpots } from "../../logic/lines";
import { added, refId } from "../../logic/picking";
import { keySays } from "../../logic/readout";
import { clickKeys, pressKeys } from "./press";

/**
 * The line between two keys: a press selects both (Ctrl/Shift adds them, and drags nothing), so the strip
 * changes that part, and a pull moves them with the rest of the selection. A line that waits only goes up
 * and down, with the key whose level is under the press, where a height is a value. A double click adds a
 * point there.
 */
export const lineGrip: Grip<LineSpot> = {
  id: "line",
  spots: lineSpots,
  distance: lineDistance,
  reach: keyframeConfig.graph.slack.line,
  press: ({ refs, curve }, panel, additive) => pressKeys(panel, curve.id, refs, additive, added),
  click: ({ refs, curve }, panel) => clickKeys(panel, curve.id, refs),
  pull(spot, scene, move) {
    const level = levelAt(spot, scene, move.x);
    if (level === undefined || !spot.curve.view.dragsValue) return pullKeys(scene, move);
    return pullLevel(scene, spot.curve, level, move);
  },
  // Of its left key, unless only the right one moves.
  says({ curve, refs }, edit) {
    const moved = new Set(edit.keys.map(refId));
    const { keyId } = refs.find((ref) => moved.has(refId(ref))) ?? refs[0];
    return keySays(curve, keyId, edit);
  },
  menu: (_spot, menus) => menus.curves(),
  open: ({ refs }, actions, { time }) => actions.addPoint(refs[0], time),
};
