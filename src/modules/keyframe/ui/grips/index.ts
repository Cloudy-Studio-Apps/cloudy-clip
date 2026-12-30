// What can be grabbed on the graph, in the order they win a press.
import type { Grip } from "../../keyframe.grips.types";
import { cornerGrip } from "./corner.grip";
import { handleGrip } from "./handle.grip";
import { keyGrip } from "./key.grip";
import { knobGrip } from "./knob.grip";
import { lineGrip } from "./line.grip";

/** Those that sit at a place, which nothing else may cover. */
export const SPOT_GRIPS: readonly Grip[] = [handleGrip, cornerGrip, knobGrip, keyGrip];

export const GRIPS: readonly Grip[] = [...SPOT_GRIPS, lineGrip];
