import { MICROS_PER_SECOND } from "@/core";
import type { MotionPath, ProjectState } from "@/modules/project";
import { pathConfig } from "../path.config";
import type { Follower } from "../path.types";
import { near, tripSpan } from "./followers";
import { frameOf, travelersOf } from "./spacing";

/** When a follower leaves, in words, counted from the first one the delay counts: `+0.60 s`. */
export function lagText(state: ProjectState, path: MotionPath, follower: Follower): string {
  if (!tripSpan(follower.clips[0]!)) return "stands still";
  const start = (travelersOf(state, path)[0] ?? follower).leaves;
  if (near(follower.leaves, start, frameOf(state, path))) return "first";
  const after = (follower.leaves - start) / MICROS_PER_SECOND;
  return `${after > 0 ? "+" : "−"}${Math.abs(after).toFixed(pathConfig.section.decimals)} s`;
}
