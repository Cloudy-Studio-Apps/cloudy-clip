import { MICROS_PER_SECOND } from "@/core";
import { easeJumps, easeProgress, projectConfig, type KeyEase } from "@/modules/project";
import { keyframeConfig } from "../keyframe.config";
import { sampled } from "../logic/sampling";

/** A path of samples of `easeProgress`, in the thumbnail's box with room above and below for overshoot. */
function thumbPath(ease: KeyEase | undefined): string {
  const { samples, width, baseline, rise } = keyframeConfig.thumb;
  // The move's length, long enough for `sampled`'s whole units.
  const end = MICROS_PER_SECOND;
  const cuts = easeJumps(ease).map((u) => Math.ceil(u * end - projectConfig.keys.jumpSlack));
  // The end is a cut too: a curve that hasn't arrived by then (Hold) jumps there.
  const runs = sampled(0, end, end / samples, [...cuts, end], (t) => easeProgress(ease, t / end));
  return runs
    .flat()
    .map(({ t, v }, i) => {
      const x = ((t / end) * width).toFixed(1);
      return `${i ? "L" : "M"}${x} ${(baseline - v * rise).toFixed(1)}`;
    })
    .join("");
}

/** The little drawing of an ease on the preset strip. */
export function EaseThumb({ ease }: { ease: KeyEase }) {
  return (
    <svg
      width={keyframeConfig.thumb.width}
      height={keyframeConfig.thumb.height}
      viewBox={`0 0 ${keyframeConfig.thumb.width} ${keyframeConfig.thumb.height}`}
      className="shrink-0 overflow-visible"
      aria-hidden
    >
      <path
        d={thumbPath(ease)}
        fill="none"
        stroke="currentColor"
        strokeWidth={keyframeConfig.thumb.lineWidth}
      />
    </svg>
  );
}
