import { easeProgress, type KeyEase } from "@/modules/project";
import { keyframeConfig } from "../keyframe.config";

/** A path of samples of `easeProgress`, in the thumbnail's box with room above and below for overshoot. */
function thumbPath(ease: KeyEase | undefined): string {
  const { samples, width, baseline, rise } = keyframeConfig.thumb;
  let d = "";
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    d += `${i ? "L" : "M"}${(u * width).toFixed(1)} ${(baseline - easeProgress(ease, u) * rise).toFixed(1)}`;
  }
  return d;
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
