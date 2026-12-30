import { memo, type RefObject } from "react";
import type { Clip } from "@/modules/project";
import type { DragEdge } from "@/modules/timeline";
import { cn } from "@/ui";
import { depthOf, EDGES } from "../logic/marks";
import { motionConfig } from "../motion.config";
import { useMarkDrag } from "./mark.drag.hook";

interface EdgeGripProps {
  clip: Clip;
  edge: DragEdge;
  selected: boolean;
  /** The element the marks take their places from (`markVars`). */
  root: RefObject<HTMLElement | null>;
}

/** The white line where a part ends, to drag how long it takes; none when that end was cut off with the rest. */
export const EdgeGrip = memo(function EdgeGrip({ clip, edge, selected, root }: EdgeGripProps) {
  const drag = useMarkDrag(root);
  if (depthOf(clip, edge).line > clip.duration) return null;
  return (
    <div
      data-motion-grip={edge}
      title={motionConfig.parts[edge].takes}
      className={cn(
        "pointer-events-auto absolute inset-y-0 cursor-ew-resize border-clip-foreground",
        EDGES[edge].side === "left" ? "border-l-2" : "border-r-2",
        !selected && "opacity-0 group-hover:opacity-100",
      )}
      style={{ left: `var(--${edge}-grip)`, width: `var(--${edge}-grip-width)` }}
      onPointerDown={(e) => drag(e, clip, edge)}
    />
  );
});
