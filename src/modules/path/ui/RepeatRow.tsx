import { Minus, Plus } from "lucide-react";
import { useStore } from "zustand";
import { useKernel, useModule } from "@/core";
import { FieldRow } from "@/modules/inspector";
import { projectConfig, projectRef, type PathRepeat } from "@/modules/project";
import { IconButton, SegmentedControl } from "@/ui";
import { pathConfig } from "../path.config";
import { setTrip } from "../path.trip.commands";
import { useTripPlay } from "./trip.play.hook";

const REPEATS = [
  { value: "once", label: "Once" },
  { value: "loop", label: "Loop" },
  { value: "pingpong", label: "Back and forth" },
] as const;

/** How often a clip's trip goes, and its laps when it repeats; a change plays the trip. */
export function RepeatRow({ clipId }: { clipId: string }) {
  const { bus } = useKernel();
  const show = useTripPlay();
  const follow = useStore(useModule(projectRef).store.api, (s) => s.clips[clipId]?.follow);
  if (!follow) return null;
  const { repeat, laps } = follow;
  const label = repeat === "pingpong" ? "Trips" : "Laps";

  const change = async (to: { repeat?: PathRepeat; laps?: number }) => {
    const result = await bus.run(setTrip, { clipIds: [clipId], ...to });
    if (result.ok) await show(clipId);
  };

  return (
    <>
      <FieldRow label="Repeat">
        <SegmentedControl
          label="Repeat"
          options={REPEATS}
          value={repeat}
          onChange={(next) => {
            if (next !== repeat) void change({ repeat: next });
          }}
        />
      </FieldRow>
      {repeat !== "once" && (
        <FieldRow label={label}>
          <IconButton
            label={`Fewer ${label.toLowerCase()}`}
            disabled={laps <= pathConfig.laps.least}
            onClick={() => void change({ laps: laps - 1 })}
          >
            <Minus />
          </IconButton>
          <span className="min-w-8 text-center font-mono text-xs">{laps}</span>
          <IconButton
            label={`More ${label.toLowerCase()}`}
            disabled={laps >= projectConfig.path.maxLaps}
            onClick={() => void change({ laps: laps + 1 })}
          >
            <Plus />
          </IconButton>
          <span className="ml-2 text-xs text-muted-foreground">in the same bar</span>
        </FieldRow>
      )}
    </>
  );
}
