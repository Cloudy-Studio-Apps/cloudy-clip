import {
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Eraser,
  Minus,
  Plus,
  SquareDashed,
  TriangleAlert,
  Waypoints,
} from "lucide-react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import { Button } from "@/ui";
import { automaskRef } from "../automask.ref";
import { usePickingActions } from "./picking.actions.hook";
import { BarSeparator, PickingViews } from "./PickingViews";

/** The bar over the frame while picking: tools, views, problems, Track and Done. */
export function PickingBar({ maskId, clipId }: { maskId: string | null; clipId: string }) {
  const { ui, status } = useModule(automaskRef);
  const tool = useStore(ui, (s) => s.tool);
  const problems = useStore(status, (s) => s.masks[`${clipId}/${maskId}`]?.problems.length ?? 0);
  const actions = usePickingActions();
  const pick = (next: typeof tool) => ui.setState({ tool: next });
  const variant = (name: typeof tool) => (tool === name ? "primary" : "secondary");
  return (
    <div
      className="pointer-events-auto absolute left-1/2 top-2 z-10 flex -translate-x-1/2 items-center gap-0.5 whitespace-nowrap rounded-md border border-border bg-popover p-1 shadow-md"
      onPointerDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <Button size="sm" variant={variant("add")} title="Add (click)" onClick={() => pick("add")}>
        <Plus /> Add
      </Button>
      <Button
        size="sm"
        variant={variant("remove")}
        title="Take away (Alt+click)"
        onClick={() => pick("remove")}
      >
        <Minus /> Remove
      </Button>
      <Button
        size="sm"
        variant={variant("box")}
        title="Draw a box around it"
        onClick={() => pick("box")}
      >
        <SquareDashed /> Box
      </Button>
      <Button
        size="sm"
        data-clear
        title="Clear this frame's clicks"
        aria-label="Clear frame"
        onClick={actions.clear}
      >
        <Eraser />
      </Button>
      <BarSeparator />
      <PickingViews />
      <BarSeparator />
      <Button
        size="sm"
        disabled={problems === 0}
        title="Previous problem frame ([)"
        aria-label="Previous problem"
        onClick={() => actions.problem(-1)}
      >
        <TriangleAlert /> <ChevronLeft />
      </Button>
      <span className="min-w-4 text-center font-mono text-xs font-bold text-muted-foreground">
        {problems}
      </span>
      <Button
        size="sm"
        disabled={problems === 0}
        title="Next problem frame (])"
        aria-label="Next problem"
        onClick={() => actions.problem(1)}
      >
        <ChevronRight /> <TriangleAlert />
      </Button>
      <BarSeparator />
      <Button
        size="sm"
        disabled={maskId === null}
        title="Track to the start"
        aria-label="Track earlier"
        onClick={() => actions.track("back")}
      >
        <ChevronsLeft />
      </Button>
      <Button
        size="sm"
        disabled={maskId === null}
        title="Track the whole clip"
        onClick={() => actions.track("both")}
      >
        <Waypoints /> Track
      </Button>
      <Button
        size="sm"
        disabled={maskId === null}
        title="Track to the end"
        aria-label="Track later"
        onClick={() => actions.track("fwd")}
      >
        <ChevronsRight />
      </Button>
      <BarSeparator />
      <Button size="sm" variant="primary" onClick={actions.done}>
        <Check /> Done
      </Button>
    </div>
  );
}
