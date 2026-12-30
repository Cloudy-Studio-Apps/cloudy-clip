import { useStore } from "zustand";
import { useModule } from "@/core";
import { elementRef } from "@/modules/element";
import { projectRef, type Clip } from "@/modules/project";

/** What stands for the clip's picture while there is none: its element's icon on its color. */
export function ClipStill({ clip }: { clip: Clip }) {
  const project = useStore(useModule(projectRef).store.api, (s) => s);
  const display = useModule(elementRef)
    .get(clip.kind)
    ?.definition.display(clip, { project, track: project.tracks[clip.trackId] });
  const Icon = display?.icon;
  return (
    <span
      aria-hidden
      className="grid size-full place-items-center text-clip-foreground"
      style={display && { backgroundColor: `var(--${display.color})` }}
    >
      {Icon && <Icon className="size-5" />}
    </span>
  );
}
