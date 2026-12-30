// What can be grabbed on the graph, in the order they win a press.
import type { Grip } from "../../keyframe.grips.types";
import { cornerGrip } from "./corner.grip";
import { handleGrip } from "./handle.grip";
import { keyGrip } from "./key.grip";
import { lineGrip } from "./line.grip";

export const GRIPS: readonly Grip[] = [handleGrip, cornerGrip, keyGrip, lineGrip];
