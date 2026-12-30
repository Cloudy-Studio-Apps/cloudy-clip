import { keyframeConfig } from "../../keyframe.config";
import type { CornerSpot, Grip } from "../../keyframe.grips.types";
import { cornerSpots, pullCorner } from "../../logic/corners";
import { cornerSays } from "../../logic/readout";
import { keyGrip } from "./key.grip";

const { handleRadius, slack } = keyframeConfig.graph;

/**
 * The corner of a hold on a picked part: sideways it says when the value jumps, up or down it moves the
 * level it is on. A press changes nothing, since its part is picked already.
 */
export const cornerGrip: Grip<CornerSpot> = {
  id: "corner",
  spots: cornerSpots,
  // It is drawn as a handle.
  reach: handleRadius + slack.handle,
  yieldsTo: keyGrip,
  press: () => true,
  pull: pullCorner,
  says: cornerSays,
  menu: (_spot, menus) => menus.curves(),
};
