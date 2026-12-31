import { useStore } from "zustand";
import { useModule } from "@/core";
import { elementRef } from "@/modules/element";
import { previewRef } from "@/modules/preview";
import { projectRef } from "@/modules/project";
import { selectionSubject, timelineRef } from "@/modules/timeline";
import { transformRef, useVisibleLayers } from "@/modules/transform";
import { spaceConfig } from "../space.config";
import { spaceGroup } from "../space.group";
import { TurnHandle } from "./TurnHandle";

/**
 * The turn handle over the preview frame, on the picture that has the canvas box, when its element can
 * turn in space. Gone while another tool works on the canvas or has the box hidden, and while the
 * preview draws flat for one.
 */
export function TurnOverlay() {
  const project = useModule(projectRef).store;
  const { boxHidden, canvasTaken } = useModule(transformRef);
  const selection = useStore(useModule(timelineRef).view, (s) => s.selection);
  const hidden = useStore(boxHidden, (s) => s.owners.length > 0);
  // Its own drag takes the canvas too.
  const taken = useStore(canvasTaken, (s) =>
    s.owners.some((owner) => owner !== spaceConfig.handle.id),
  );
  const flat = useStore(useModule(previewRef).picture.view, (s) => s.flat.length > 0);
  // As the box: one clip, or one linked picture and sound.
  const hasSubject = useStore(project.api, (s) => selectionSubject(s, selection) !== undefined);
  // Reading the layers costs on each tick of playback: only while the handle can show.
  return hasSubject && !hidden && !taken && !flat ? <SelectedTurn selection={selection} /> : null;
}

/** The handle on the selected picture, if it is on screen and can turn. */
function SelectedTurn({ selection }: { selection: readonly string[] }) {
  const project = useModule(projectRef).store;
  const elements = useModule(elementRef);
  const layer = useVisibleLayers().find(({ clipId }) => selection.includes(clipId));
  const clip = useStore(project.api, (s) => (layer ? s.clips[layer.clipId] : undefined));
  const turns = elements.get(clip?.kind ?? "media")?.groups.some((g) => g.id === spaceGroup.id);
  if (!layer || !clip || !turns) return null;
  return (
    <div className="pointer-events-none absolute inset-0">
      <TurnHandle key={clip.id} clip={clip} layer={layer} />
    </div>
  );
}
