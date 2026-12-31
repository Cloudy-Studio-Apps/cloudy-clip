/** How far an In or Out has got at its furthest, for what must not come back when its curve swings. */
import { clamp01 } from "@/core";
import { easeProgress, type KeyEase } from "@/modules/project";
import { motionConfig } from "../motion.config";

const { samples } = motionConfig.add.blur;

/** The most of its way (0 to 1) a curve has done up to `share` of its time. Read at fixed steps, so it never falls. */
export function reached(ease: KeyEase | undefined, share: number): number {
  let most = 0;
  for (let i = 0; i <= share * samples && most < 1; i++)
    most = Math.max(most, easeProgress(ease, i / samples));
  return clamp01(most);
}
