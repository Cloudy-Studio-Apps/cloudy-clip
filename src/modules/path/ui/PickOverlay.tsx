import { Check } from "lucide-react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import { elementRef } from "@/modules/element";
import { clipPlacement, projectRef, useOpenFormat } from "@/modules/project";
import { toFramePoint, topmostAt, useVisibleLayers } from "@/modules/transform";
import { Button } from "@/ui";
import { canFollow } from "../logic/clips";
import { pathRef } from "../path.ref";
import { usePicking, usePickingEnd } from "./picking.hook";

/**
 * Over the frame while clips are added to a path (`ui.picking`): a click on a picture picks its clip
 * or takes it back, picked and following ones show a ✓, and a bar names the path with Done and Cancel.
 */
export function PickOverlay() {
  const picking = useStore(useModule(pathRef).ui, (s) => s.picking !== null);
  usePickingEnd();
  return picking ? <PickFrame /> : null;
}

/** Mounted only while picking, so the layers are followed only then. */
function PickFrame() {
  const { ui } = useModule(pathRef);
  const elements = useModule(elementRef);
  const project = useModule(projectRef).store.api;
  const { toggle, done, cancel } = usePicking();
  const picking = useStore(ui, (s) => s.picking);
  const state = useStore(project);
  const format = useOpenFormat();
  const layers = useVisibleLayers();
  if (!picking || !format) return null;

  const pictures = layers
    .filter((layer) => !layer.matte && canFollow(elements, state, layer.clipId))
    .map(({ clipId, source, transform, fit }) => ({
      clipId,
      placement: clipPlacement(format, source, transform, fit),
      picked:
        picking.clipIds.includes(clipId) || state.clips[clipId]?.follow?.pathId === picking.pathId,
    }));

  return (
    <div
      className="pointer-events-auto absolute inset-0 cursor-copy"
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.button !== 0) return;
        const point = toFramePoint(e.currentTarget, format, e.clientX, e.clientY);
        const hit =
          pictures[
            topmostAt(
              pictures.map(({ placement }) => placement),
              point,
            )
          ];
        if (hit) toggle(hit.clipId);
      }}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      {pictures.map(
        ({ clipId, placement, picked }) =>
          picked && (
            <Check
              key={clipId}
              aria-hidden
              className="pointer-events-none absolute size-6 -translate-x-1/2 -translate-y-1/2 rounded-xs bg-primary p-1 text-primary-foreground"
              style={{
                left: `${(placement.cx / format.width) * 100}%`,
                top: `${(placement.cy / format.height) * 100}%`,
              }}
            />
          ),
      )}
      <div
        className="absolute left-1/2 top-2 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-md border border-border bg-popover p-1 text-sm shadow-md"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <span className="px-1">Click clips to add to {state.paths?.[picking.pathId]?.name}</span>
        <Button size="sm" onClick={done}>
          Done
        </Button>
        <Button size="sm" variant="secondary" onClick={cancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
