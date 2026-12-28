import type { ProjectFormat } from "@/modules/project";
import { keyframeConfig } from "../keyframe.config";

const { lineWidth, dash } = keyframeConfig.motionPath;

interface MovementLineProps {
  /** An SVG path, in output px from the frame's center. */
  d: string;
  format: ProjectFormat;
}

/** The dashed line of a movement over the frame: where a picture's keys or its motion path take it. */
export function MovementLine({ d, format: { width, height } }: MovementLineProps) {
  return (
    <svg
      className="absolute inset-0 size-full overflow-visible"
      viewBox={`${-width / 2} ${-height / 2} ${width} ${height}`}
      preserveAspectRatio="none"
    >
      <path
        d={d}
        fill="none"
        className="stroke-primary"
        strokeWidth={lineWidth}
        strokeDasharray={dash}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
