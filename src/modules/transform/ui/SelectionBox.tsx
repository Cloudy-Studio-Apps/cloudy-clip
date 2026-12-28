import { forwardRef } from "react";
import type { ClipPlacement, ClipTransform, ProjectFormat } from "@/modules/project";
import type { BoxSide } from "../transform.types";
import { boxStyle, pivotStyle } from "./box.style";
import { transformConfig } from "../transform.config";

const HANDLE = "absolute size-2 border border-primary bg-white";
/** Where each handle sits, by its side. */
const CORNERS = {
  lt: "-left-1 -top-1",
  rt: "-right-1 -top-1",
  lb: "-bottom-1 -left-1",
  rb: "-bottom-1 -right-1",
} satisfies Partial<Record<BoxSide, string>>;
const SIDES_X = {
  l: "-left-1 top-1/2 -translate-y-1/2",
  r: "-right-1 top-1/2 -translate-y-1/2",
} satisfies Partial<Record<BoxSide, string>>;
const SIDES_Y = {
  t: "-top-1 left-1/2 -translate-x-1/2",
  b: "-bottom-1 left-1/2 -translate-x-1/2",
} satisfies Partial<Record<BoxSide, string>>;

interface SelectionBoxProps {
  placement: ClipPlacement;
  /** Where the pivot is; only for a box that shows it. */
  transform?: ClipTransform;
  format: ProjectFormat;
  /** Which handles to show: each only when the element supports the fields it changes. */
  handles: {
    scale: boolean;
    rotate: boolean;
    stretchX: boolean;
    stretchY: boolean;
    pivot: boolean;
  };
}

/**
 * The outline of the selected picture (or of anything placed like one): drag inside to move, a corner to
 * scale, a side to stretch (past the pivot flips), the handle on top to rotate (Shift snaps to 15°),
 * Alt+drag the crosshair to move the pivot (a plain drag on it moves the picture). Handles are found by
 * their `data-handle` attribute, those on a corner or a side also by `data-side` (`BoxSide`); a handle
 * whose field the element doesn't support isn't shown.
 */
export const SelectionBox = forwardRef<HTMLDivElement, SelectionBoxProps>(function SelectionBox(
  { placement, transform, format, handles },
  ref,
) {
  return (
    <div
      ref={ref}
      data-handle="move"
      className="absolute cursor-move outline outline-1 outline-primary"
      style={boxStyle(placement, format)}
    >
      {/* First, so a handle sitting on the pivot stays on top of it. */}
      {handles.pivot && transform && (
        <i
          data-handle="pivot"
          title="Pivot (Alt+drag to move it)"
          className="absolute size-3.5 -translate-x-1/2 -translate-y-1/2 cursor-move rounded-xs border border-primary"
          style={pivotStyle(transform)}
        >
          <span className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-primary" />
          <span className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-primary" />
        </i>
      )}
      {handles.scale &&
        Object.entries(CORNERS).map(([side, place]) => (
          <i
            key={side}
            data-handle="scale"
            data-side={side}
            className={`${HANDLE} cursor-nwse-resize ${place}`}
          />
        ))}
      {handles.stretchX &&
        Object.entries(SIDES_X).map(([side, place]) => (
          <i
            key={side}
            data-handle="stretchX"
            data-side={side}
            className={`${HANDLE} cursor-ew-resize ${place}`}
          />
        ))}
      {handles.stretchY &&
        Object.entries(SIDES_Y).map(([side, place]) => (
          <i
            key={side}
            data-handle="stretchY"
            data-side={side}
            className={`${HANDLE} cursor-ns-resize ${place}`}
          />
        ))}
      {handles.rotate && (
        <>
          <span className="pointer-events-none absolute -top-5 left-1/2 h-4 w-px bg-primary" />
          <i
            data-handle="rotate"
            title={`Rotate (Shift snaps to ${transformConfig.rotation.shiftStep}°)`}
            className="absolute -top-7 left-1/2 size-2.5 -translate-x-1/2 cursor-grab border border-primary bg-white"
          />
        </>
      )}
    </div>
  );
});
