import { useRef } from "react";
import { Check } from "lucide-react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import { elementRef } from "@/modules/element";
import { clipPlacement, projectRef, useOpenFormat, type ProjectFormat } from "@/modules/project";
import {
  pickLayer,
  shownPoint,
  toFramePoint,
  useLayerMoves,
  useTakeCanvas,
  useVisibleLayers,
  type VisibleLayer,
} from "@/modules/transform";
import { Button } from "@/ui";
import { canFollow } from "../logic/clips";
import { pathRef } from "../path.ref";
import { spot } from "./path.paint";
import { usePicking, usePickingEnd } from "./picking.hook";

/** Where a picked picture's ✓ goes: its center, wherever its card has it; nowhere behind the viewer. */
function markAt(layer: VisibleLayer, format: ProjectFormat) {
  const { cx, cy } = clipPlacement(format, layer.source, layer.transform, layer.fit);
  const at = shownPoint(layer, { x: cx, y: cy });
  return at
    ? { display: "", ...spot(at.x - format.width / 2, at.y - format.height / 2, format) }
    : { display: "none" };
}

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
  useTakeCanvas("path.picking");
  const elements = useModule(elementRef);
  const project = useModule(projectRef).store.api;
  const { toggle, done, cancel } = usePicking();
  const picking = useStore(ui, (s) => s.picking);
  const state = useStore(project);
  const format = useOpenFormat();
  const layers = useVisibleLayers();
  const root = useRef<HTMLDivElement>(null);
  useLayerMoves((now) => {
    for (const layer of now) {
      const mark = root.current?.querySelector<SVGElement>(`[data-picked="${layer.clipId}"]`);
      if (mark) Object.assign(mark.style, markAt(layer, format));
    }
  });
  if (!picking || !format) return null;

  const pictures = layers
    .filter((layer) => !layer.matte && canFollow(elements, state, layer.clipId))
    .map((layer) => ({
      ...layer,
      picked:
        picking.clipIds.includes(layer.clipId) ||
        state.clips[layer.clipId]?.follow?.pathId === picking.pathId,
    }));

  return (
    <div
      ref={root}
      className="pointer-events-auto absolute inset-0 cursor-copy"
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.button !== 0) return;
        const point = toFramePoint(e.currentTarget, format, e.clientX, e.clientY);
        const hit = pickLayer(pictures, format, point);
        if (hit) toggle(hit.clipId);
      }}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      {pictures.map(
        (layer) =>
          layer.picked && (
            <Check
              key={layer.clipId}
              aria-hidden
              data-picked={layer.clipId}
              className="pointer-events-none absolute size-6 -translate-x-1/2 -translate-y-1/2 rounded-xs bg-primary p-1 text-primary-foreground"
              style={markAt(layer, format)}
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
