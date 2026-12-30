import type { Grip, HandleSpot } from "../../keyframe.grips.types";
import { handleSpots, pullHandle } from "../../logic/handles";
import { handleSays } from "../../logic/readout";
import { KNOB_REACH } from "../../logic/grips";
import { keyGrip } from "./key.grip";

/**
 * A handle of a selected key: a press picks it, so Delete takes it off, and a pull shapes the curve on its
 * side. One that is off is pulled out.
 */
export const handleGrip: Grip<HandleSpot> = {
  id: "handle",
  spots: handleSpots,
  reach: KNOB_REACH,
  yieldsTo: keyGrip,
  press({ ref, at }, { view }) {
    view.setState({ handle: { key: ref, side: at.side } });
    return true;
  },
  pull: pullHandle,
  says: handleSays,
  menu: ({ off }, menus) => menus.handle(off),
};
