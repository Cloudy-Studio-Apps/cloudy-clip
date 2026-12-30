import { ArrowRight } from "lucide-react";
import { useEffect, useRef } from "react";
import { useModule } from "@/core";
import { FieldRow, type FieldControlProps } from "@/modules/inspector";
import { cn } from "@/ui";
import { tileScene } from "../logic/tile";
import { motionConfig } from "../motion.config";
import { motionRef } from "../motion.ref";
import { ClipStill } from "./ClipStill";
import { useMotionTab } from "./tab.context";

/** Row by row from the top left; the clip is in the middle. */
const SIDES = Object.entries(motionConfig.directions).map(([id, side]) => ({ id, ...side }));

/** The clip at rest, small, between the arrows. */
function PadPicture() {
  const tab = useMotionTab();
  const { find } = useModule(motionRef);
  const canvas = useRef<HTMLCanvasElement>(null);
  const picture = tab?.picture;
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    const scene = tileScene(find, "in");
    if (ctx && picture) scene.draw(ctx, picture, scene.still);
  }, [find, picture]);
  if (!tab) return null;
  const { width, height } = motionConfig.tile;
  return picture ? (
    <canvas ref={canvas} width={width} height={height} className="w-full" />
  ) : (
    <ClipStill clip={tab.clip} />
  );
}

/** Where the clip comes from or goes to: eight arrows around it (the `motion-direction` control). */
export function DirectionControl({ path, value, disabled, live }: FieldControlProps) {
  const part = useMotionTab()?.part ?? "in";
  const label = motionConfig.parts[part].side;
  const current = SIDES.find(({ id }) => id === value);
  return (
    <FieldRow label={label}>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-0.5">
        <div
          role="radiogroup"
          aria-label={label}
          className="grid h-[84px] w-[132px] shrink-0 grid-cols-[1fr_1.6fr_1fr] grid-rows-3 rounded-xs bg-surface-sunken"
        >
          {SIDES.map(({ id, x, y, label: side }) => {
            // An In moves in from that side, an Out away to it.
            const angle = (Math.atan2(y, x) * 180) / Math.PI + (part === "in" ? 180 : 0);
            const on = id === value;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={side}
                title={side}
                disabled={disabled}
                style={{ gridArea: `${y + 2} / ${x + 2}` }}
                className="group/way grid cursor-pointer place-items-center disabled:cursor-default"
                onClick={() => live.commit({ [path]: id })}
              >
                <span
                  className={cn(
                    "grid size-6 place-items-center rounded-xs",
                    on
                      ? "bg-mark text-mark-foreground"
                      : "text-muted-foreground group-hover/way:bg-hover group-hover/way:text-foreground",
                  )}
                >
                  <ArrowRight
                    aria-hidden
                    className="size-4"
                    style={{ transform: `rotate(${angle}deg)` }}
                  />
                </span>
              </button>
            );
          })}
          <span className="col-start-2 row-start-2 grid min-h-0 place-items-center overflow-hidden">
            <PadPicture />
          </span>
        </div>
        <span className="font-mono text-[13px] font-bold">{current?.label.toLowerCase()}</span>
      </div>
    </FieldRow>
  );
}
