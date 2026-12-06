import { useStore } from "zustand";
import { Spline, Wand2, Waypoints } from "lucide-react";
import { formatTimecode, notify, useKernel, useModule } from "@/core";
import { InspectorSection, type InspectorContext } from "@/modules/inspector";
import { maskRef } from "@/modules/mask";
import { orderedMasks } from "@/modules/project";
import { Button, ProgressBar, SegmentedControl } from "@/ui";
import { setAutoOptions } from "../automask.commands";
import { automaskRef } from "../automask.ref";
import { trackAgain } from "../automask.rows";
import type { AutoShape, MaskJobState } from "../automask.types";
import { tagOf } from "../logic/status";
import { timelineTime } from "../logic/time";
import { AutoTag } from "./AutoTag";
import { ClickList } from "./ClickList";
import { ProblemLine } from "./ProblemLine";
import { RefineFields } from "./RefineFields";

const QUALITY = [
  { value: "faster", label: "Faster", hint: "Faster: quick to track" },
  {
    value: "better",
    label: "Better",
    hint: "Better: finer edges, slower. Changing quality tracks again.",
  },
] as const;

function statusText(job: MaskJobState | undefined, range: string | null, hasClicks: boolean) {
  switch (job?.state) {
    case "changed":
      return "Showing the last tracking until Track or Done.";
    case "ready":
      return range ?? "";
    case "failed":
      return job.error ?? "Tracking failed.";
    default:
      return hasClicks ? "Press Track." : "Click the thing, then Track.";
  }
}

/**
 * The Mask tab's section for the selected auto mask: its status (with progress and Cancel while it
 * works), problem spans, the clicked frames, Edit clicks and Track, Quality and Refine.
 */
export function AutoSection({ context }: { context: InspectorContext }) {
  const { clip } = context;
  const { bus } = useKernel();
  const { ui, status, jobs } = useModule(automaskRef);
  const selectedId = useStore(useModule(maskRef).ui, (s) => s.selectedMaskId);
  const masks = orderedMasks(clip);
  const mask = masks.find((m) => m.id === selectedId) ?? masks[0];
  const key = `${clip.id}/${mask?.id}`;
  const job = useStore(status, (s) => s.masks[key]);
  if (!mask || mask.shape.kind !== "auto") return null;
  const shape: AutoShape = mask.shape;
  const maskId = mask.id;

  const busy = job?.state === "tracking" || job?.state === "refining";
  const done = job?.state === "ready" || job?.state === "changed";
  const matte = job?.lastMatte;
  const range =
    matte && !matte.still
      ? [timelineTime(clip, matte.from), timelineTime(clip, matte.to)].sort((a, b) => a - b)
      : null;
  const rangeText = range ? `${formatTimecode(range[0]!)} – ${formatTimecode(range[1]!)}` : null;
  const fail = (result: { ok: boolean; error?: { message: string } }) => {
    if (!result.ok) notify("error", result.error?.message ?? "That didn't work.");
  };

  return (
    <InspectorSection title="Auto mask">
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex min-h-7 items-center gap-2 text-base text-muted-foreground">
          <AutoTag
            tag={
              busy
                ? {
                    tone: "busy",
                    label: `${job.state === "refining" ? "Refining" : "Tracking"} ${Math.round(job.progress * 100)}%`,
                  }
                : tagOf(job)
            }
          />
          {busy ? (
            <>
              <ProgressBar value={job.progress} className="flex-1" />
              <Button size="sm" onClick={() => jobs.cancel(clip.id, maskId)}>
                Cancel
              </Button>
            </>
          ) : (
            <span className="min-w-0 flex-1">
              {statusText(job, rangeText, shape.prompts.length > 0)}
            </span>
          )}
        </div>
        {job?.state === "ready" && (
          <ProblemLine clip={clip} maskId={maskId} problems={job.problems} />
        )}
        <ClickList
          clip={clip}
          prompts={shape.prompts}
          tracked={done ? matte?.prompts : undefined}
        />
        <div className="flex gap-1.5">
          <Button
            size="sm"
            title="Click on the picture to add, correct or take away frames"
            onClick={() => ui.setState({ picking: { clipId: clip.id, maskId } })}
          >
            <Wand2 /> Edit clicks
          </Button>
          <Button
            size="sm"
            disabled={shape.prompts.length === 0 || busy}
            title="Track the mask over the clicked frames"
            onClick={() => void trackAgain(bus, jobs, clip.id, maskId)}
          >
            <Waypoints /> Track
          </Button>
          <Button
            size="sm"
            disabled={job?.state !== "ready" || !matte}
            title={
              job?.state === "ready"
                ? "Make a path mask with points and keys that follow the object"
                : "Track the mask and let it finish before converting it."
            }
            onClick={() => ui.setState({ converting: { clipId: clip.id, maskId } })}
          >
            <Spline /> Convert
          </Button>
        </div>
        <SegmentedControl
          label="Quality"
          options={QUALITY}
          value={shape.quality}
          onChange={(quality) =>
            quality !== shape.quality &&
            void bus.run(setAutoOptions, { clipId: clip.id, maskId, quality }).then(fail)
          }
        />
        <RefineFields clip={clip} maskId={maskId} shape={shape} />
      </div>
    </InspectorSection>
  );
}
