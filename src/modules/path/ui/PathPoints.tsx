import type { MotionPath, PointPart, ProjectFormat } from "@/modules/project";
import { cn } from "@/ui";
import { pathConfig } from "../path.config";
import { FrameSvg } from "./FrameSvg";
import { hasHandle, spot } from "./path.paint";

const SIDES = ["in", "out"] as const;

interface PathPointsProps {
  path: MotionPath;
  /** The point whose handles show, if any. */
  selected: number | null;
  format: ProjectFormat;
  /** A press on a point or a handle. */
  onGrab(event: React.PointerEvent, index: number, part: PointPart): void;
}

/** The points of the shown path, and the selected one's two handles on their stems. */
export function PathPoints({ path, selected, format, onGrab }: PathPointsProps) {
  const shown = selected === null ? null : path.points[selected]!;
  return (
    <>
      {shown && (
        <FrameSvg format={format}>
          {SIDES.map((side) => (
            <line
              key={side}
              data-stem={`${selected}:${side}`}
              x1={shown.x}
              y1={shown.y}
              x2={shown.x + shown[`${side}X`]}
              y2={shown.y + shown[`${side}Y`]}
              className="stroke-primary"
              strokeWidth={pathConfig.line.stemWidth}
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </FrameSvg>
      )}
      {path.points.map((p, i) => (
        <i
          key={i}
          data-point={i}
          title="Drag to move this point (Ctrl pulls a handle out of a corner)"
          className={cn(
            "pointer-events-auto absolute -ml-1 -mt-1 block size-2 cursor-move border border-primary shadow-[0_0_0_1px_var(--background)]",
            i === selected ? "bg-primary" : "bg-background",
          )}
          style={spot(p.x, p.y, format)}
          onPointerDown={(e) => onGrab(e, i, "point")}
        />
      ))}
      {shown &&
        SIDES.map((side) => (
          <i
            key={side}
            data-handle={`${selected}:${side}`}
            title="Drag to bend the curve (Alt moves this handle alone)"
            className={cn(
              "absolute -ml-1 -mt-1 block size-2 cursor-move rounded-full bg-primary shadow-[0_0_0_1px_var(--background)]",
              hasHandle(shown, side) ? "pointer-events-auto" : "pointer-events-none",
            )}
            style={spot(shown.x + shown[`${side}X`], shown.y + shown[`${side}Y`], format)}
            onPointerDown={(e) => onGrab(e, selected!, side)}
          />
        ))}
    </>
  );
}
