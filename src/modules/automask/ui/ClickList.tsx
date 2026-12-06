import { Crosshair, SquareDashed } from "lucide-react";
import { formatTimecode, useModule } from "@/core";
import { previewRef } from "@/modules/preview";
import type { AutoPrompt, Clip } from "@/modules/project";
import { IconButton, cn } from "@/ui";
import { changedSince } from "../logic/status";
import { timelineTime } from "../logic/time";

/** The frames you clicked on: time, clicks that add and take away, a box, whether it changed since the last tracking; the arrow goes there. */
export function ClickList({
  clip,
  prompts,
  tracked,
}: {
  clip: Clip;
  prompts: AutoPrompt[];
  /** The clicks the last tracking was made from, when there is one. */
  tracked: AutoPrompt[] | undefined;
}) {
  const { playback } = useModule(previewRef);
  if (prompts.length === 0) {
    return <div className="text-base text-muted-foreground">No clicks yet.</div>;
  }
  return (
    <ul className="m-0 flex list-none flex-col p-0">
      {prompts.map((prompt) => {
        const time = timelineTime(clip, prompt.at);
        const add = prompt.points.filter((p) => p.include).length;
        const take = prompt.points.length - add;
        return (
          <li
            key={prompt.at}
            className="flex items-center gap-2 border-t border-border py-1 font-mono text-xs text-muted-foreground"
          >
            <b className="min-w-[52px] font-bold text-foreground">{formatTimecode(time)}</b>
            <span className={cn(add > 0 && "text-online")}>+{add}</span>
            <span className={cn(take > 0 && "text-destructive")}>−{take}</span>
            {prompt.box && <SquareDashed className="size-3.5" aria-label="Box" />}
            <span className="flex-1" />
            {tracked && changedSince(prompt, tracked) && (
              <span className="text-sand-300">changed</span>
            )}
            <IconButton label="Go to this frame" onClick={() => playback.seek(time)}>
              <Crosshair />
            </IconButton>
          </li>
        );
      })}
    </ul>
  );
}
