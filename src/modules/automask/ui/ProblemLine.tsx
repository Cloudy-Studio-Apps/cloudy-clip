import { Check, ChevronLeft, ChevronRight, TriangleAlert } from "lucide-react";
import { formatTimecode } from "@/core";
import type { Clip, MaskId } from "@/modules/project";
import { IconButton } from "@/ui";
import type { ProblemSpan } from "../automask.types";
import { timelineTime } from "../logic/time";
import { AutoTag } from "./AutoTag";
import { usePickingActions } from "./picking.actions.hook";

/** The tracked mask's problem spans: how many, where, and ◀ ▶ to step the playhead through them. */
export function ProblemLine({
  clip,
  maskId,
  problems,
}: {
  clip: Clip;
  maskId: MaskId;
  problems: ProblemSpan[];
}) {
  const actions = usePickingActions();
  const subject = { clipId: clip.id, maskId };
  if (problems.length === 0) {
    return (
      <div className="flex items-center gap-1.5 text-base text-muted-foreground">
        <Check className="size-3.5" /> No problem frames found.
      </div>
    );
  }
  const where = problems
    .map(
      (p) =>
        `${formatTimecode(Math.min(timelineTime(clip, p.from), timelineTime(clip, p.to)))} ${p.kind}`,
    )
    .join(" · ");
  return (
    <div className="flex min-w-0 items-center gap-1.5 text-base">
      <AutoTag
        tag={{
          tone: "warn",
          label: `${problems.length} problem span${problems.length > 1 ? "s" : ""}`,
        }}
      />
      <TriangleAlert className="size-3.5 shrink-0 text-sand-300" />
      <span
        className="min-w-0 flex-1 truncate font-mono text-xs text-muted-foreground"
        title={where}
      >
        {where}
      </span>
      <IconButton label="Previous problem" onClick={() => actions.problem(-1, subject)}>
        <ChevronLeft />
      </IconButton>
      <IconButton label="Next problem" onClick={() => actions.problem(1, subject)}>
        <ChevronRight />
      </IconButton>
    </div>
  );
}
