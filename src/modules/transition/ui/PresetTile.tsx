import { useStore } from "zustand";
import { useKernel, useModule, notify } from "@/core";
import { PreviewTile, TileButton } from "@/ui";
import { junctionRef } from "@/modules/junction";
import { projectRef } from "@/modules/project";
import { timelineRef } from "@/modules/timeline";
import { previewOnCut } from "../logic/preview";
import { applyTransition } from "../transition.apply.command";
import { transitionConfig } from "../transition.config";
import type { TransitionPresetDefinition } from "../transition.types";
import { startPresetDrag } from "./preset.gesture";
import { usePresetThumbnail } from "./thumbnail.hook";

/**
 * One preset: its thumbnail (it plays while hovered or focused) and name. A click applies it to the selected
 * cut, or to the cut after the selected clip; a drag drops it on a cut of the timeline.
 */
export function PresetTile({ preset }: { preset: TransitionPresetDefinition }) {
  const { bus } = useKernel();
  const timeline = useModule(timelineRef);
  const project = useModule(projectRef).store;
  const junctions = useModule(junctionRef);
  const thumbnail = usePresetThumbnail(preset);
  const used = useStore(project.api, (s) =>
    Object.values(s.junctions).some((junction) => junction.props.preset === preset.id),
  );

  const apply = () => {
    const { junctionSelection, selection } = timeline.view.getState();
    const state = project.getState();
    const junctionId = junctionSelection[0];
    // A video's picture and sound are selected together; only the picture can take a transition.
    const clipId =
      selection.find((id) => {
        const clip = state.clips[id];
        return clip !== undefined && state.tracks[clip.trackId]?.kind === "video";
      }) ?? selection[0];
    if (junctionId !== undefined) void bus.run(applyTransition, { preset: preset.id, junctionId });
    else if (clipId !== undefined) void bus.run(applyTransition, { preset: preset.id, clipId });
    else notify("info", "Select a clip or a cut first");
  };

  return (
    <TileButton
      name={preset.name}
      on={used}
      title="Click to apply to the selected cut, or drag onto a cut on the timeline"
      className="cursor-grab"
      {...thumbnail.handlers}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        startPresetDrag(e.nativeEvent, preset.name, {
          onClick: apply,
          cutAt: (x, y) => {
            const cut = timeline.cutTarget(x, y);
            const track = cut && project.getState().tracks[cut.trackId];
            const tracks = junctions.get("transition")?.definition.tracks;
            return cut && track && tracks?.includes(track.kind) ? cut : null;
          },
          onHover: (cut) => {
            const kind = junctions.get("transition")?.definition;
            if (!cut || !kind) return timeline.previewCut(null);
            const landing = previewOnCut(project.getState(), kind, cut);
            timeline.previewCut({ cut, label: preset.name, icon: kind.icon, ...landing });
          },
          onDrop: (cut) =>
            void bus.run(applyTransition, {
              preset: preset.id,
              leftClipId: cut.left.id,
              rightClipId: cut.right.id,
            }),
        });
      }}
    >
      <PreviewTile
        canvasRef={thumbnail.canvasRef}
        width={transitionConfig.thumbnail.width}
        height={transitionConfig.thumbnail.height}
        className="aspect-video"
      />
    </TileButton>
  );
}
