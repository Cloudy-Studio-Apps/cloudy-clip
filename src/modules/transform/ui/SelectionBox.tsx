import { forwardRef } from "react";
import type { ClipPlacement, ClipTransform, ProjectFormat, SpacePlace } from "@/modules/project";
import type { BoxSide } from "../transform.types";
import { boxLook } from "./box.style";
import { transformConfig } from "../transform.config";

const CURSORS = {
  scale: "cursor-nwse-resize",
  stretchX: "cursor-ew-resize",
  stretchY: "cursor-ns-resize",
} as const;

/** What the handle on each side does. */
const SIDES = {
  lt: "scale",
  rt: "scale",
  lb: "scale",
  rb: "scale",
  l: "stretchX",
  r: "stretchX",
  t: "stretchY",
  b: "stretchY",
} satisfies Record<BoxSide, keyof typeof CURSORS>;

interface SelectionBoxProps {
  placement: ClipPlacement;
  /** Where the picture's card lands on the screen; missing when it is flat. */
  place?: SpacePlace;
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
 * The outline of the selected picture (or of anything placed like one), a layer over the whole frame: drag
 * inside to move, a corner to scale, a side to stretch (past the pivot flips), the handle on top to rotate
 * (Shift snaps to 15°), Alt+drag the crosshair to move the pivot (a plain drag on it moves the picture).
 * Around a card in space it has the card's shape, with handles of the same size. Handles are found by
 * their `data-handle` attribute, those on a corner or a side also by `data-side` (`BoxSide`); a handle
 * whose field the element doesn't support isn't shown. It takes presses where its parent does.
 */
export const SelectionBox = forwardRef<HTMLDivElement, SelectionBoxProps>(function SelectionBox(
  { placement, place, transform, format, handles },
  ref,
) {
  const { outline, outlineStyle, parts } = boxLook(placement, format, place, transform);
  return (
    <div ref={ref} data-selection-box className="absolute inset-0">
      <svg
        className="absolute inset-0 size-full overflow-visible"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        <polygon
          data-handle="move"
          points={outline}
          fill="transparent"
          vectorEffect="non-scaling-stroke"
          className="cursor-move stroke-primary"
          style={outlineStyle}
        />
      </svg>
      {/* First, so a handle sitting on the pivot stays on top of it. */}
      {handles.pivot && transform && (
        <i
          data-handle="pivot"
          title="Pivot (Alt+drag to move it)"
          className="absolute size-3.5 cursor-move rounded-xs border border-primary"
          style={parts.pivot}
        >
          <span className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-primary" />
          <span className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-primary" />
        </i>
      )}
      {Object.entries(SIDES).map(
        ([side, handle]) =>
          handles[handle] && (
            <i
              key={side}
              data-handle={handle}
              data-side={side}
              className={`absolute size-2 border border-primary bg-white ${CURSORS[handle]}`}
              style={parts[side]}
            />
          ),
      )}
      {handles.rotate && (
        <i
          data-handle="rotate"
          title={`Rotate (Shift snaps to ${transformConfig.rotation.shiftStep}°)`}
          className="absolute size-2.5 cursor-grab border border-primary bg-white"
          style={parts.rotate}
        >
          {/* Its stem: what `box.rotateGap` leaves between it and the handle on the top side. */}
          <span className="pointer-events-none absolute left-1/2 top-full h-3.75 w-px bg-primary" />
        </i>
      )}
    </div>
  );
});
