// The ways to look at a curve on the graph: what each draws, and what dragging in it means.
import { clamp, roundTo } from "@/core";
import {
  animationConfig,
  fromSide,
  graphNumber,
  handleAtSpeed,
  sideHandle,
} from "@/modules/animation";
import { keyframeConfig } from "../keyframe.config";
import type { GraphView } from "../keyframe.graph.types";
import { formatValue, momentText, readoutText } from "./format";
import { handleTime } from "./handles";
import { graphValue } from "./progress";
import { runsOf } from "./runs";
import { speedReader, speedsAt, speedSide } from "./speed";

const value: GraphView = {
  id: "value",
  label: "Value",
  hint: "The value over time",
  per: "",
  dragsValue: true,
  zero: false,
  shows: (field) => (field.blend === "number" ? field : undefined),
  runs: (curve, from, to, step, moments) =>
    runsOf(curve, from, to, step, moments, () => (t) => graphValue(curve.track, t)),
  side: ({ owner, track }, i, side) => sideHandle(owner, track, i, side),
  heights: ({ track }, i) => [graphNumber(track, i)],
  handleAt: ({ side, handles }, key) => key + (handles?.[side].v ?? 0),
  slope: ({ speed }) => speed,
  pulled: ({ side }, reach, height, key) => ({
    x: fromSide(side, reach),
    v: height - key,
  }),
  handleSays({ owner, track, field }, side, key) {
    const height = value.handleAt(side, key);
    const { x } = side.handles![side.side];
    return momentText(
      handleTime(owner, track, side.left, x),
      field.blend === "number"
        ? formatValue(height, field)
        : `${Math.round((height - side.left) * 100)} %`,
    );
  },
};

const speed: GraphView = {
  id: "speed",
  label: "Speed",
  hint: "How fast the value changes: high is fast, 0 is still",
  per: "/s",
  dragsValue: false,
  zero: true,
  shows({ blend, display }) {
    // A color or a shape goes from key to key: a share of the way.
    if (blend !== "number") return { display: { scale: 100, unit: "%" } };
    // A speed has no sides: a pan's "L" and "R" are places.
    return { display: display && { ...display, sides: undefined } };
  },
  runs: (curve, from, to, step, moments) =>
    runsOf(curve, from, to, step, moments, (...between) => speedReader(curve, ...between)),
  side: speedSide,
  heights: speedsAt,
  handleAt: (side) => side.speed,
  slope: () => 0,
  // One without a reach has no speed of its own.
  pulled: (side, reach, height) =>
    handleAtSpeed(side, clamp(reach, animationConfig.sides.leastReach, 1), height),
  handleSays({ field }, { speed: now, reach }) {
    const reaches = roundTo(reach * 100, keyframeConfig.cell.rowDecimals);
    const said = `${formatValue(now, speed.shows(field)!)}${speed.per}`;
    return readoutText(said, `reaches ${reaches} %`);
  },
};

/**
 * Every way to look at the curves, in the order of the switch. The rest of the graph asks the entry
 * and never which it is.
 */
export const GRAPH_VIEWS: Record<GraphView["id"], GraphView> = { value, speed };
