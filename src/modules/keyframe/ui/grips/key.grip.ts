import { keyframeConfig } from "../../keyframe.config";
import type { Grip, KeySpot } from "../../keyframe.grips.types";
import { pullKeys } from "../../logic/edits";
import { keySpots } from "../../logic/graph";
import { keySays } from "../../logic/readout";
import { clickKeys, pressKeys } from "./press";

const { keyRadius, keyOutline, slack } = keyframeConfig.graph;

/**
 * A key: a press selects it (Ctrl/Shift toggles, and drags nothing), and a pull moves every selected key
 * in time and value. A click on one of several selected keys leaves only that one, and a
 * double click opens the popover that edits it.
 */
export const keyGrip: Grip<KeySpot> = {
  id: "key",
  spots: keySpots,
  // The square around the pointer, not a circle.
  distance: (spot, x, y) => Math.max(Math.abs(spot.x - x), Math.abs(spot.y - y)),
  reach: keyRadius + slack.key,
  covers: (spot, x, y) => Math.abs(spot.x - x) + Math.abs(spot.y - y) <= keyRadius + keyOutline,
  press: ({ ref, curve }, panel, additive) => pressKeys(panel, curve.id, [ref], additive),
  click: ({ ref, curve }, panel) => clickKeys(panel, curve.id, [ref]),
  pull: (_spot, scene, move) => pullKeys(scene, move),
  says: ({ curve, ref }, edit) => keySays(curve, ref.keyId, edit),
  menu: (_spot, menus, at) => menus.selection(at),
  open: (_spot, actions, { x, y }) => actions.edit({ x, y }),
};
