import { Check } from "lucide-react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import { elementRef } from "@/modules/element";
import { projectRef, type Clip } from "@/modules/project";
import { cn } from "@/ui";
import { canFollow } from "../logic/clips";
import { pathRef } from "../path.ref";
import { usePicking } from "./picking.hook";

/**
 * Over a clip on the timeline while clips are added to a path: it takes the press from the clip. One
 * that can follow is picked or taken back and shows a ✓; one that can't is dimmed.
 */
export function PickBadge({ clip }: { clip: Clip }) {
  const { ui } = useModule(pathRef);
  const elements = useModule(elementRef);
  const project = useModule(projectRef).store.api;
  const { toggle } = usePicking();
  const picking = useStore(ui, (s) => s.picking);
  const can = useStore(project, (s) => canFollow(elements, s, clip.id));
  const follows = useStore(project, (s) => s.clips[clip.id]?.follow?.pathId);
  if (!picking) return null;

  const already = follows === picking.pathId;
  const picked = already || picking.clipIds.includes(clip.id);
  return (
    <div
      className={cn(
        "pointer-events-auto absolute inset-0 flex items-center justify-center",
        !can && "cursor-default bg-background/60",
        can && !picked && "cursor-copy border border-dashed border-primary",
        picked && "border border-primary bg-primary/30",
        already && "cursor-default",
      )}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.button === 0 && can) toggle(clip.id);
      }}
      onDoubleClick={(e) => e.stopPropagation()}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      {picked && (
        <Check
          aria-label={already ? "Already follows the path" : "Picked"}
          className="size-4 rounded-xs bg-primary p-0.5 text-primary-foreground"
        />
      )}
    </div>
  );
}
