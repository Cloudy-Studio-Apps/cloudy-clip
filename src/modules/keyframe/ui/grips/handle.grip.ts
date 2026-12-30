import { MICROS_PER_SECOND } from "@/core";
import { keyframeConfig } from "../../keyframe.config";
import type { HandleSpot } from "../../keyframe.graph.types";
import type { Grip } from "../../keyframe.grips.types";
import { easeEdit } from "../../logic/edits";
import { handleEases, handleSpots } from "../../logic/handles";

const { handleRadius, slack } = keyframeConfig.graph;

/** A handle of a selected key: a pull shapes the curve on its side. */
export const handleGrip: Grip<HandleSpot> = {
  id: "handle",
  spots: handleSpots,
  reach: handleRadius + slack.handle,
  press: () => true,
  pull(spot, { pxPerSecond, scrollLeft }, { dx, dy }) {
    const time = ((spot.x + dx + scrollLeft) / pxPerSecond) * MICROS_PER_SECOND;
    return easeEdit(handleEases(spot, time, spot.scale.toValue(spot.y + dy)));
  },
};
