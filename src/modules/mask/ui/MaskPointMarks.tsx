import { useModule } from "@/core";
import { hasHandle, type PointPart } from "@/modules/path";
import type { Clip, MaskId, PathPoint, PointId, ProjectFormat } from "@/modules/project";
import { cn, ContextMenu } from "@/ui";
import { POINT_COORDS, pointPath } from "../logic/keys";
import { maskRef } from "../mask.ref";
import type { useMaskEdit } from "./mask.edit.hook";
import { overlayOf, spot } from "./mask.paint";

interface MaskPointMarksProps {
  clip: Clip;
  maskId: MaskId;
  order: readonly PointId[];
  /** The points in frame px, in `order`. */
  points: readonly PathPoint[];
  /** Index of the selected point, or -1. */
  selected: number;
  format: ProjectFormat;
  edit: ReturnType<typeof useMaskEdit>;
  onGrab(e: React.PointerEvent<HTMLElement>, index: number, part: PointPart): void;
}

/** A press on the canvas that closes the menu lets go of nothing: the overlay skips a prevented one. */
function keepSelection(e: PointerEvent): void {
  if (e.target instanceof Element && overlayOf(e.target)) e.preventDefault();
}

/**
 * A path mask's points on the canvas and the selected one's handles; one of no length takes no
 * press, so a corner stays draggable. A right click on either selects the point and opens its menu:
 * **Animate this point on its own** (`mask.animatePoint`).
 */
export function MaskPointMarks({
  clip,
  maskId,
  order,
  points,
  selected,
  format,
  edit,
  onGrab,
}: MaskPointMarksProps) {
  const { ui } = useModule(maskRef);
  const shown = selected < 0 ? null : points[selected]!;

  const menu = () => {
    const pointId = ui.getState().selectedPointId;
    if (pointId === null) return [];
    const own = POINT_COORDS.every((c) => clip.animation?.[pointPath(maskId, pointId, c)]);
    return [
      {
        label: `Animate this point on its own${own ? " (it already is)" : ""}`,
        disabled: own,
        onSelect: () =>
          void edit.run("mask.animatePoint", {
            clipId: clip.id,
            maskId,
            pointId,
            at: edit.now(),
          }),
      },
    ];
  };

  return (
    // The menu is a portal: its presses would reach the overlay and deselect the mask.
    <div className="contents" onPointerDown={(e) => e.stopPropagation()}>
      <ContextMenu items={menu} onPressOutside={keepSelection}>
        <div className="contents">
          {points.map((p, i) => (
            <i
              key={order[i]}
              data-point={i}
              title="Drag to move this point (Ctrl pulls a handle out of a corner)"
              className={cn(
                "pointer-events-auto absolute -ml-1 -mt-1 block size-2 cursor-move border border-primary shadow-[0_0_0_1px_var(--background)]",
                i === selected ? "bg-primary" : "bg-background",
              )}
              style={spot(p, format)}
              onPointerDown={(e) => onGrab(e, i, "point")}
              onContextMenu={() => ui.setState({ selectedPointId: order[i]! })}
            />
          ))}
          {shown &&
            (["in", "out"] as const).map((side) => (
              <i
                key={side}
                data-handle={`${selected}:${side}`}
                title="Drag to bend the curve (Alt moves this handle alone)"
                className={cn(
                  "absolute -ml-1 -mt-1 block size-2 cursor-move rounded-full bg-primary shadow-[0_0_0_1px_var(--background)]",
                  hasHandle(shown, side) ? "pointer-events-auto" : "pointer-events-none",
                )}
                style={spot(
                  { x: shown.x + shown[`${side}X`], y: shown.y + shown[`${side}Y`] },
                  format,
                )}
                onPointerDown={(e) => onGrab(e, selected, side)}
              />
            ))}
        </div>
      </ContextMenu>
    </div>
  );
}
