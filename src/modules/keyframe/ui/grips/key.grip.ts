import { keyframeConfig } from "../../keyframe.config";
import type { Grip, KeySpot } from "../../keyframe.grips.types";
import { pullKeys } from "../../logic/edits";
import { keySpots } from "../../logic/graph";
import { refId, toggled } from "../../logic/picking";

const { keyRadius, slack } = keyframeConfig.graph;

/**
 * A key: a press selects it (Ctrl/Shift toggles, and drags nothing), and a pull moves every selected
 * key in time and value. A click on one of several selected keys leaves only that one.
 */
export const keyGrip: Grip<KeySpot> = {
  id: "key",
  spots: keySpots,
  // The square around the pointer, not a circle.
  distance: (spot, x, y) => Math.max(Math.abs(spot.x - x), Math.abs(spot.y - y)),
  reach: keyRadius + slack.key,
  press({ ref }, { view }, additive) {
    const { selection } = view.getState();
    if (additive) {
      view.setState({ selection: toggled(selection, [ref]) });
      return false;
    }
    const held = selection.some((s) => refId(s) === refId(ref));
    if (!held) view.setState({ selection: [ref] });
    return true;
  },
  click({ ref }, { view }) {
    if (view.getState().selection.length > 1) view.setState({ selection: [ref] });
  },
  pull: (_spot, scene, move) => pullKeys(scene, move),
};
