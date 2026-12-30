import { presetOf } from "@/modules/project";
import { keyframeConfig } from "../../keyframe.config";
import type { Grip, LineSpot } from "../../keyframe.grips.types";
import { pullKeys } from "../../logic/edits";
import { lineDistance, lineSpots } from "../../logic/lines";
import { added, refId } from "../../logic/picking";
import { keySays } from "../../logic/readout";
import { clickKeys, pressKeys } from "./press";

/**
 * The line between two keys: a press selects both (Ctrl/Shift adds them, and drags nothing), so the strip
 * changes that part, and a pull moves them with the rest of the selection. A line that holds only goes up
 * and down, with the key that starts it, where a height is a value. A double click adds a point there.
 */
export const lineGrip: Grip<LineSpot> = {
  id: "line",
  spots: lineSpots,
  distance: lineDistance,
  reach: keyframeConfig.graph.slack.line,
  press: ({ refs, curve }, panel, additive) => pressKeys(panel, curve.id, refs, additive, added),
  click: ({ refs, curve }, panel) => clickKeys(panel, curve.id, refs),
  pull({ refs, curve, index }, scene, move) {
    const holds = presetOf(curve.track.keys[index]!.ease) === "hold";
    if (!holds || !curve.view.dragsValue) return pullKeys(scene, move);
    return pullKeys({ ...scene, selection: new Set([refId(refs[0])]) }, { ...move, dx: 0 });
  },
  // Of its left key, which a line that holds moves alone.
  says: ({ curve, refs }, edit) => keySays(curve, refs[0].keyId, edit),
  menu: (_spot, menus) => menus.curves(),
  open: ({ refs }, actions, { time }) => actions.addPoint(refs[0], time),
};
