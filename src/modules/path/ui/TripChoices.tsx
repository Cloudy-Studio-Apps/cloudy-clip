import { useStore } from "zustand";
import { useKernel, useModule } from "@/core";
import { FieldRow } from "@/modules/inspector";
import { projectRef } from "@/modules/project";
import { cn } from "@/ui";
import { choiceDrawing } from "../logic/choice.drawing";
import { ARRIVES, choicesOf, LEAVES, tripEase } from "../logic/trip";
import { pathConfig } from "../path.config";
import { setTrip } from "../path.trip.commands";
import { useTripPlay } from "./trip.play.hook";

const { width, height, margin, lineWidth } = pathConfig.section.choice;

/** Each side's choices with their curve alone: the other side at full speed. Sampled once. */
const SIDES = {
  leave: {
    label: "Leaves",
    choices: LEAVES.map(({ id, label }) => ({
      id,
      label,
      drawing: choiceDrawing(tripEase(id, "stop", 1), 1),
    })),
  },
  arrive: {
    label: "Arrives",
    choices: ARRIVES.map(({ id, label, lands }) => ({
      id,
      label,
      drawing: choiceDrawing(tripEase("now", id, 1), lands),
    })),
  },
};

/** How a clip's trip leaves or arrives, each choice drawn with its curve; a change plays the trip. */
export function TripChoices({ clipId, side }: { clipId: string; side: keyof typeof SIDES }) {
  const { bus } = useKernel();
  const show = useTripPlay();
  const lit = useStore(useModule(projectRef).store.api, (s) => {
    const clip = s.clips[clipId];
    return clip ? choicesOf(clip)[side] : null;
  });
  const { label, choices } = SIDES[side];

  return (
    <FieldRow label={label}>
      <div role="radiogroup" aria-label={label} className="grid min-w-0 flex-1 grid-cols-4 gap-1">
        {choices.map((choice) => (
          <button
            key={choice.id}
            type="button"
            role="radio"
            aria-checked={choice.id === lit}
            className={cn(
              "flex cursor-pointer flex-col items-center gap-0.5 rounded-xs border border-transparent py-1 text-2xs text-muted-foreground hover:bg-hover",
              choice.id === lit && "border-primary bg-primary-soft text-foreground",
            )}
            onClick={async () => {
              if (choice.id === lit) return;
              const result = await bus.run(setTrip, { clipIds: [clipId], [side]: choice.id });
              if (result.ok) await show(clipId);
            }}
          >
            <svg
              aria-hidden
              viewBox={`0 ${-margin} ${width} ${height + 2 * margin}`}
              width={width}
              height={height + 2 * margin}
              className="overflow-visible"
            >
              <path d={choice.drawing} fill="none" stroke="currentColor" strokeWidth={lineWidth} />
            </svg>
            {choice.label}
          </button>
        ))}
      </div>
    </FieldRow>
  );
}
