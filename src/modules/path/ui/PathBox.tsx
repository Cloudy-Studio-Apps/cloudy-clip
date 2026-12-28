import { useMemo } from "react";
import type { MotionPath, ProjectFormat } from "@/modules/project";
import { SelectionBox, type BoxSide } from "@/modules/transform";
import { boxPlacement } from "../logic/box";
import type { BoxGrip } from "../path.types";

/** All of the box's handles; a path has no pivot. */
const HANDLES = { scale: true, rotate: true, stretchX: true, stretchY: true, pivot: false };

interface PathBoxProps {
  path: MotionPath;
  format: ProjectFormat;
  /** A press on a handle. */
  onGrab(event: React.PointerEvent, grip: BoxGrip): void;
}

/**
 * The box around the selected path, the same as a clip's: eight handles resize it and one turns it
 * (`startBoxDrag`). Only the handles take presses, so what is inside it can still be pressed.
 */
export function PathBox({ path, format, onGrab }: PathBoxProps) {
  const placement = useMemo(() => boxPlacement(path.points, path.closed, format), [path, format]);
  const press = (e: React.PointerEvent<HTMLDivElement>) => {
    const { handle, side } = (e.target as HTMLElement).dataset;
    onGrab(e, handle === "rotate" ? "rotate" : (side as BoxSide));
  };
  return (
    <div className="absolute inset-0 [&_i]:pointer-events-auto" onPointerDown={press}>
      <SelectionBox placement={placement} format={format} handles={HANDLES} />
    </div>
  );
}
