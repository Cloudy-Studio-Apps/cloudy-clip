import type { Grip, KnobSpot } from "../../keyframe.grips.types";
import { KNOB_REACH } from "../../logic/grips";
import { knobSpots, pullKnob } from "../../logic/knobs";
import { knobSays } from "../../logic/readout";
import { keyGrip } from "./key.grip";

/**
 * The knob that shapes a Spring or Steps on a picked part: sideways it says how many bounces or steps, up
 * and down how much a spring swings. A press changes nothing, since its part is picked already.
 */
export const knobGrip: Grip<KnobSpot> = {
  id: "knob",
  spots: knobSpots,
  reach: KNOB_REACH,
  yieldsTo: keyGrip,
  press: () => true,
  pull: pullKnob,
  says: knobSays,
  menu: (_spot, menus) => menus.curves(),
};
