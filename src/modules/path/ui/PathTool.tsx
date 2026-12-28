import { Spline } from "lucide-react";
import { useState } from "react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import { elementRef } from "@/modules/element";
import { projectRef } from "@/modules/project";
import { selectionSubject, timelineRef, ToolbarAction } from "@/modules/timeline";
import { Popover } from "@/ui";
import { followGroup } from "../path.group";
import { PathMenu } from "./PathMenu";

/** The timeline toolbar's Path button: the menu for the one selected clip that can follow a path. */
export function PathTool() {
  /** The clip the menu was opened for. */
  const [openFor, setOpenFor] = useState<string | null>(null);
  const elements = useModule(elementRef);
  const selection = useStore(useModule(timelineRef).view, (s) => s.selection);
  // The one selected clip that can follow; a picture and its linked sound count as one.
  const clipId = useStore(useModule(projectRef).store.api, (s) => {
    if (!selectionSubject(s, selection)) return undefined;
    return selection.find((id) => {
      const clip = s.clips[id];
      const track = s.tracks[clip?.trackId ?? ""];
      if (!clip || !track) return false;
      const groups = elements.get(clip.kind ?? "media")?.groups;
      return groups?.some(
        (group) => group.id === followGroup.id && group.appliesTo?.(clip, track) !== false,
      );
    });
  });

  // Gone or another one selected: closed for good, not until the next selection.
  if (openFor !== null && openFor !== clipId) setOpenFor(null);
  const open = openFor !== null && openFor === clipId;

  return (
    <Popover
      open={open}
      onOpenChange={(next) => setOpenFor(next ? (clipId ?? null) : null)}
      trigger={
        <ToolbarAction
          icon={<Spline />}
          label={clipId ? "Move along a path" : "Select one clip with a picture to move it"}
          disabled={!clipId}
        >
          Path
        </ToolbarAction>
      }
    >
      {clipId && <PathMenu clipId={clipId} onClose={() => setOpenFor(null)} />}
    </Popover>
  );
}
