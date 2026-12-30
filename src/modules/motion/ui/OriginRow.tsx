import { FieldRow, ResetRow } from "@/modules/inspector";
import { projectConfig, type EdgeBlock } from "@/modules/project";
import { cn } from "@/ui";
import { motionConfig } from "../motion.config";
import type { MotionSectionProps } from "../motion.tab.types";
import type { Block } from "../motion.types";

const { reach } = projectConfig.motion;
const SIDES = [-reach, 0, reach];
/** Row by row from the top left. */
const POINTS = SIDES.flatMap((y) => SIDES.map((x) => ({ x, y })));

/** A point's name: "Top left", "Center". */
const nameOf = (point: { x: number; y: number }): string =>
  Object.values(motionConfig.directions).find(
    ({ x, y }) => x === Math.sign(point.x) && y === Math.sign(point.y),
  )?.label ?? "Center";

/** The point of the clip that stays in place while it grows or turns, as nine dots. */
export function OriginRow({ subject, edit }: MotionSectionProps) {
  const read = (block: Block) => (block as EdgeBlock).origin;
  const origin = read(subject.block);
  const label = motionConfig.parts[subject.part].origin;
  const now = origin ?? { x: 0, y: 0 };
  return (
    <ResetRow
      changed={origin !== undefined}
      mixed={subject.mixed(read)}
      onReset={() => edit.live.commit({ origin: null })}
    >
      <FieldRow label={label}>
        <div
          role="radiogroup"
          aria-label={label}
          title="The point of the clip that stays in place"
          className="grid h-14 w-24 grid-cols-3 border border-dashed border-border-strong"
        >
          {POINTS.map((point) => {
            const on = point.x === now.x && point.y === now.y;
            return (
              <button
                key={`${point.x},${point.y}`}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={nameOf(point)}
                title={nameOf(point)}
                className="group/dot grid cursor-pointer place-items-center"
                onClick={() => edit.live.commit({ origin: point })}
              >
                <span
                  className={cn(
                    "rounded-full",
                    on
                      ? "size-2.5 bg-foreground"
                      : "size-1.5 bg-border-strong group-hover/dot:bg-foreground",
                  )}
                />
              </button>
            );
          })}
        </div>
      </FieldRow>
    </ResetRow>
  );
}
