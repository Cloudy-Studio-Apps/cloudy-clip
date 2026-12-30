import { MICROS_PER_SECOND } from "@/core";
import { easeProgress, jumpTimes, type KeyEase } from "@/modules/project";
import { keyframeConfig } from "../keyframe.config";
import { sampled } from "../logic/sampling";

/** A path of samples of `easeProgress`, in the thumbnail's box with room above and below for overshoot. */
function thumbPath(ease: KeyEase | undefined): string {
  const { samples, width, baseline, rise } = keyframeConfig.thumb;
  // The move's length, long enough for `sampled`'s whole units.
  const end = MICROS_PER_SECOND;
  // The end is a cut too: a curve that hasn't arrived by then (Hold) jumps there.
  const runs = sampled(0, end, end / samples, [...jumpTimes(ease, end), end], (t) =>
    easeProgress(ease, t / end),
  );
  // From the start's own value, which a curve that jumps at once (Jump) leaves there.
  return [{ t: 0, v: 0 }, ...runs.flat()]
    .map(({ t, v }, i) => {
      const x = ((t / end) * width).toFixed(1);
      return `${i ? "L" : "M"}${x} ${(baseline - v * rise).toFixed(1)}`;
    })
    .join("");
}

/** The little drawing of an ease, on the strip and in a menu's pictures. */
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
