import { keyframeConfig } from "../keyframe.config";
import type { SideShape } from "../keyframe.types";

const { halves } = keyframeConfig.diamond;
const shapes = Object.keys(halves) as SideShape[];

/** Turns a half around its middle, which keeps its way from one end to the other. */
const turned = (half: string) => half.replace(/[\d.-]+/g, (n) => String(-n));

const row = <T>(make: (shape: SideShape) => T) =>
  Object.fromEntries(shapes.map((s) => [s, make(s)])) as Record<SideShape, T>;

/** The nine outlines of a key's diamond, by how the value arrives and then how it leaves. */
export const DIAMOND_PATHS = row((arrives) =>
  row((leaves) => `M${halves[leaves]} L${turned(halves[arrives])}Z`),
);
