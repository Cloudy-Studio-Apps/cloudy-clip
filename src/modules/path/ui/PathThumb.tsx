import { pathData, type PathPoint } from "@/modules/project";
import { lineBounds } from "../logic/box";
import { pathConfig } from "../path.config";

const { width, height, lineWidth } = pathConfig.thumb;

/** A path's points as a small drawing: its whole line, fitted into the box. */
export function PathThumb({ points, closed }: { points: readonly PathPoint[]; closed: boolean }) {
  const { left, right, top, bottom } = lineBounds(points, closed);
  return (
    <svg
      aria-hidden
      // A straight line has no size one way, and a view box of none draws nothing.
      viewBox={`${left} ${top} ${right - left || 1} ${bottom - top || 1}`}
      width={width}
      height={height}
      className="shrink-0 overflow-visible text-primary"
    >
      <path
        d={pathData(points, closed)}
        fill="none"
        stroke="currentColor"
        strokeWidth={lineWidth}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
