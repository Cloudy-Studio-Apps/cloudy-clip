/** The actions only Curves has: Smooth, and what each side of a key can switch (`SIDE_SWITCHES`). */
import { Spline } from "lucide-react";
import type { KeyActionSpec, PanelActions } from "./keyframe.actions.types";
import type { SideSwitchId } from "./keyframe.graph.types";
import type { KeySide } from "./keyframe.types";
import { SIDES } from "./logic/slopes";
import { SIDE_SWITCHES } from "./logic/switches";

/** What the switches share: what they switch and the sides. Their pictures are `SideTiles`. */
const switching = (what: SideSwitchId, sides: readonly KeySide[]) => ({
  label: sides.map((side) => SIDE_SWITCHES[what].labels[side]).join(" and "),
  keyboardOnly: true as const,
  needs: "selection" as const,
  view: "curves" as const,
  switches: { what, sides },
  run: (actions: PanelActions) => actions.switchSides(SIDE_SWITCHES[what], sides),
});

/** Spread into `KEY_ACTIONS`. */
export const CURVE_ACTIONS = {
  smooth: {
    id: "keyframe.smooth",
    label: "Smooth",
    hint: "Turn the selected keys' linear segments into curves with handles, and bring the handles on both sides of each key in line, also when keys move",
    icon: Spline,
    needs: "selection",
    view: "curves",
    run: (actions) => actions.smooth(),
  },
  handles: {
    id: "keyframe.handles",
    shortcuts: [{ key: "h" }],
    ...switching("handles", SIDES),
  },
  handlesLeft: {
    id: "keyframe.handles-left",
    shortcuts: [{ key: "h", shift: true }],
    ...switching("handles", ["in"]),
  },
  handlesRight: {
    id: "keyframe.handles-right",
    shortcuts: [{ key: "h", mod: true, shift: true }],
    ...switching("handles", ["out"]),
  },
  holdAfter: {
    id: "keyframe.hold-after",
    shortcuts: [{ key: "h", alt: true }],
    ...switching("hold", ["out"]),
  },
  holdBefore: {
    id: "keyframe.hold-before",
    shortcuts: [{ key: "h", alt: true, shift: true }],
    ...switching("hold", ["in"]),
  },
} satisfies Record<string, KeyActionSpec>;
