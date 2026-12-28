import { Plus, X } from "lucide-react";
import { useStore } from "zustand";
import { MICROS_PER_SECOND, useKernel, useModule } from "@/core";
import { elementRef } from "@/modules/element";
import { FieldRow } from "@/modules/inspector";
import { previewRef } from "@/modules/preview";
import { formatOf, frameDuration, keyTolerance, projectRef } from "@/modules/project";
import { Button, cn, IconButton } from "@/ui";
import { clipName } from "../logic/clips";
import { followersOf } from "../logic/followers";
import { pathConfig } from "../path.config";
import { detachPath } from "../path.follow.commands";
import { pathRef } from "../path.ref";
import { usePicking } from "./picking.hook";

/**
 * Who follows a path, in the order they leave, with when; a split clip is one row. A click selects
 * it, ✕ takes it off the path, and Add clips starts picking more (then it is Done).
 */
export function WhoFollows({ clipId, pathId }: { clipId: string; pathId: string }) {
  const { bus } = useKernel();
  const { ui, selectBar } = useModule(pathRef);
  const { playback } = useModule(previewRef);
  const elements = useModule(elementRef);
  const state = useStore(useModule(projectRef).store.api);
  const picking = useStore(ui, (s) => s.picking?.pathId === pathId);
  const { start, done } = usePicking();
  const followers = followersOf(state, pathId);

  const lag = (leaves: number) => {
    const first = followers[0]!;
    const after = leaves - first.leaves;
    const near = keyTolerance(frameDuration(formatOf(state, first.clips[0]!)));
    return after <= near
      ? "first"
      : `+${(after / MICROS_PER_SECOND).toFixed(pathConfig.section.decimals)} s`;
  };

  return (
    <FieldRow label="Who follows">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        {followers.map(({ clips, leaves }) => {
          const [first] = clips;
          const name = clipName(elements, state, first!);
          return (
            <div key={first!.id} className="flex items-center gap-1">
              <button
                type="button"
                aria-current={clips.some(({ id }) => id === clipId)}
                className={cn(
                  "flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-xs px-1.5 py-1 text-left text-xs hover:bg-hover",
                  clips.some(({ id }) => id === clipId) && "bg-primary-soft",
                )}
                onClick={() => selectBar(first!.id)}
              >
                <span className="min-w-0 truncate">{name}</span>
                <span className="ml-auto shrink-0 font-mono text-2xs text-muted-foreground">
                  {lag(leaves)}
                </span>
              </button>
              <IconButton
                label={`${name} stops following`}
                onClick={() =>
                  void bus.run(detachPath, { clipIds: [first!.id], at: playback.getTime() })
                }
              >
                <X />
              </IconButton>
            </div>
          );
        })}
        <Button
          size="sm"
          variant={picking ? "primary" : "secondary"}
          onClick={() => (picking ? done() : start(pathId))}
        >
          {!picking && <Plus aria-hidden className="size-3.5" />}
          {picking ? "Click clips… Done" : "Add clips"}
        </Button>
      </div>
    </FieldRow>
  );
}
