import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { useStore } from "zustand";
import { notify, useKernel, useModule } from "@/core";
import { Button } from "@/ui";
import { cancelAutoMask } from "../automask.commands";
import { automaskRef } from "../automask.ref";
import { BarSeparator, PickingViews } from "./PickingViews";

/** The chip over the frame while a mask tracks: progress, the views, Follow and Cancel. */
export function FollowChip({ clipId, maskId }: { clipId: string; maskId: string }) {
  const { bus } = useKernel();
  const { ui, status } = useModule(automaskRef);
  const follow = useStore(ui, (s) => s.follow);
  const label = useRef<HTMLSpanElement>(null);
  const key = `${clipId}/${maskId}`;

  useEffect(() => {
    const show = () => {
      const progress = status.getState().masks[key]?.progress ?? 0;
      if (label.current) label.current.textContent = `Tracking ${Math.round(progress * 100)}%`;
    };
    show();
    return status.subscribe(show);
  }, [key, status]);

  return (
    <div
      className="pointer-events-auto absolute left-1/2 top-2 z-10 flex -translate-x-1/2 items-center gap-0.5 whitespace-nowrap rounded-md border border-border bg-popover p-1 shadow-md"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <span ref={label} className="px-2.5 font-hand text-[13px] font-bold text-muted-foreground" />
      <BarSeparator />
      <PickingViews />
      <BarSeparator />
      <Button
        size="sm"
        variant={follow ? "primary" : "secondary"}
        title="Move the playhead with the tracking"
        aria-pressed={follow}
        onClick={() => ui.setState({ follow: !follow })}
      >
        Follow
      </Button>
      <Button
        size="sm"
        onClick={() =>
          void bus.run(cancelAutoMask, { clipId, maskId }).then((result) => {
            if (!result.ok) notify("error", result.error.message);
          })
        }
      >
        <X /> Cancel
      </Button>
    </div>
  );
}
