import { useEffect, useRef } from "react";
import { useModule } from "@/core";
import { timeToPx } from "../logic/geometry";
import { timelineConfig } from "../timeline.config";
import { timelineRef } from "../timeline.ref";
import { useHeaderWidth } from "./header.width.hook";
import { useTimelineScope } from "./scope.hook";
import { rowsAbove } from "../timeline.layout";

/** The line over the lanes where a drag snaps (`snapLine`), moved without React renders. */
export function SnapLine() {
  const { snapLine, view } = useModule(timelineRef);
  const headerWidth = useHeaderWidth();
  const top = rowsAbove(useTimelineScope());
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const update = () => {
      const line = ref.current;
      if (!line) return;
      const { at } = snapLine.getState();
      line.hidden = at === null;
      if (at === null) return;
      const x = headerWidth + timeToPx(at, view.getState().pxPerSecond);
      line.style.transform = `translateX(${x}px)`;
    };
    update();
    return snapLine.subscribe(update);
  }, [snapLine, view, headerWidth]);

  return (
    <div
      ref={ref}
      aria-hidden
      hidden
      className="pointer-events-none absolute bottom-0 left-0 z-[14] bg-warning"
      style={{ top, width: timelineConfig.snap.lineWidth }}
    />
  );
}
