// How high the panel is, from the heights of its parts.
import { heightAboveDock } from "@/modules/timeline";
import { keyframeConfig } from "../keyframe.config";

const { panel, graph } = keyframeConfig;
const top = panel.borderHeight + panel.toolbarHeight;
/** The least height that is of use: the toolbar, an owner's row and `leastRows` of its properties. */
const least = top + panel.groupHeight + panel.leastRows * panel.rowHeight;
/** The same with room for the strip too, the short one. */
const withStrip = least + panel.compactStripHeight;
/** In Curves, what the graph at its least height takes with the toolbar, without a strip. */
const withGraph = top + graph.leastHeight;
const curvesFloor = withGraph + panel.compactStripHeight;

/**
 * The heights the panel goes by, in px. `least`: maximized, it is never shorter. `noStripBelow`: a shorter
 * panel has no strip. In each view, `floor` is what it asks the lanes for, `full` the most it takes until the
 * divider is dragged, and under `compactBelow` its strip is short. `region`: the height the whole timeline asks
 * for, in Curves so that a whole lane stays over the graph at its least.
 */
export const HEIGHTS = {
  least,
  noStripBelow: withStrip,
  keys: {
    floor: withStrip,
    full: panel.height,
    compactBelow: panel.compactBelow,
    region: undefined,
  },
  curves: {
    floor: curvesFloor,
    full: panel.curvesHeight,
    compactBelow: withGraph + panel.stripHeight,
    region: heightAboveDock("all") + curvesFloor,
  },
} as const;
