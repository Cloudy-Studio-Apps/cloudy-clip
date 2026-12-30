import { keyframeConfig } from "../../keyframe.config";
import type { Grip, HandleSpot } from "../../keyframe.grips.types";
import { handleSpots, pullHandle } from "../../logic/handles";
import { handleSays } from "../../logic/readout";
import { keyGrip } from "./key.grip";

const { handleRadius, slack } = keyframeConfig.graph;

/**
 * A handle of a selected key: a press picks it, so Delete takes it off, and a pull shapes the curve on its
 * side. One that is off is pulled out.
 */
export const handleGrip: Grip<HandleSpot> = {
  id: "handle",
  spots: handleSpots,
  reach: handleRadius + slack.handle,
  yieldsTo: keyGrip,
  press({ ref, at }, { view }) {
    view.setState({ handle: { key: ref, side: at.side } });
    return true;
  },
  pull: pullHandle,
  says: handleSays,
  menu: ({ off }, menus) => menus.handle(off),
};
