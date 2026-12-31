import { useMemo, useRef } from "react";
import { useStore } from "zustand";
import { useKernel, useModule, usePoint } from "@/core";
import { previewRef } from "@/modules/preview";
import {
  clipPlacement,
  projectRef,
  useOpenFormat,
  type ClipId,
  type ClipTransform,
} from "@/modules/project";
import { selectionSubject, timelineRef } from "@/modules/timeline";
import { canvasMoves } from "../transform.points";
import { transformRef } from "../transform.ref";
import { pickLayer } from "../logic/picking";
import type { TransformGestureMode } from "../transform.types";
import { toFramePoint } from "../logic/frame";
import { boxPicture } from "./box.style";
import { SelectionBox } from "./SelectionBox";
import { startTransformGesture } from "./transform.gesture";
import { useLayerMoves, useVisibleLayers } from "./layers.hook";

/**
 * Canvas tools over the preview frame: click a picture to select its clip, then move, scale,
 * stretch or rotate it, or move its pivot. Click empty space to deselect. While another tool hides
 * the box (`hideBox`), a press on a picture still selects and moves it. A plain move goes to whoever
 * takes it (`canvasMoves`); with Shift it is always the picture's own.
 */
export function TransformOverlay() {
  const project = useModule(projectRef).store;
  const timeline = useModule(timelineRef);
  const preview = useModule(previewRef);
  const { boxHidden, takeCanvas } = useModule(transformRef);
  const hidden = useStore(boxHidden, (s) => s.owners.length > 0);
  const moves = usePoint(canvasMoves);
  const { bus } = useKernel();
  const frameRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const verticalRef = useRef<HTMLDivElement>(null);
  const horizontalRef = useRef<HTMLDivElement>(null);

  const layers = useVisibleLayers();
  const format = useOpenFormat();
  const clips = useStore(project.api, (s) => s.clips);
  const selection = useStore(timeline.view, (s) => s.selection);

  const placed = useMemo(
    () =>
      layers.flatMap((layer) =>
        clips[layer.clipId]
          ? [
              {
                ...layer,
                placement: clipPlacement(format, layer.source, layer.transform, layer.fit),
              },
            ]
          : [],
      ),
    [layers, clips, format],
  );
  // One clip, or one linked picture + sound: the box goes on the selected picture.
  const hasSubject = useStore(project.api, (s) => selectionSubject(s, selection) !== undefined);
  const selected =
    hasSubject && !hidden ? placed.find((layer) => selection.includes(layer.clipId)) : undefined;

  useLayerMoves((now) => {
    const layer = now.find(({ clipId }) => clipId === selected?.clipId);
    if (layer && boxRef.current) boxPicture(boxRef.current, layer, format);
  }, frameRef);

  const showLive = (clipId: ClipId, transform: ClipTransform | null) => {
    preview.previewTransform(clipId, transform);
    takeCanvas("transform", transform !== null);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const frame = frameRef.current;
    if (e.button !== 0 || !frame) return;
    const handle = (e.target as HTMLElement).dataset.handle as TransformGestureMode | undefined;
    let target = handle && handle !== "move" ? selected : undefined;
    // The crosshair moves the pivot only with Alt (as After Effects' Pan Behind tool): a plain drag
    // on the middle of a picture still moves it.
    let mode: TransformGestureMode = handle === "pivot" && !e.altKey ? "move" : (handle ?? "move");

    if (!target) {
      const point = toFramePoint(frame, format, e.clientX, e.clientY);
      const pickable = placed.filter((layer) => !layer.matte);
      // Keep dragging the selected picture when it is under the pointer, even if covered.
      target = selected && handle === "move" ? selected : pickLayer(pickable, format, point);
      mode = "move";
      if (!target) {
        timeline.selectClip(null);
        return;
      }
      if (target !== selected) timeline.selectClip(target.clipId);
    }

    e.preventDefault();
    e.stopPropagation();
    if (mode === "move" && !e.shiftKey) {
      const { clipId, source, fit, place, space } = target;
      const show = (transform: ClipTransform | null) => {
        showLive(clipId, transform);
        // Read now: a clip selected by this press gets its box after it.
        if (!transform || !boxRef.current) return;
        boxPicture(boxRef.current, { source, transform, fit, space }, format);
      };
      const drag = { clipId, down: e.nativeEvent, frame, format, place, show };
      if (moves.some((move) => move.start(drag))) return;
    }
    // A click still selects; a picture that can't move isn't dragged.
    if (mode === "move" && !target.fields.has("x") && !target.fields.has("y")) return;
    const { clipId } = target;
    startTransformGesture({
      mode,
      clipId,
      start: target.transform,
      source: target.source,
      fit: target.fit,
      fields: target.fields,
      shift: target.shift,
      still: target.still,
      space: target.space,
      format,
      frame,
      box: target === selected ? boxRef.current : null,
      guides: { vertical: verticalRef.current, horizontal: horizontalRef.current },
      down: e.nativeEvent,
      preview,
      show: (transform) => showLive(clipId, transform),
      bus,
    });
  };

  return (
    <div
      ref={frameRef}
      data-transform-overlay
      className="pointer-events-auto absolute inset-0"
      onPointerDown={onPointerDown}
    >
      <div
        ref={verticalRef}
        hidden
        className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-blush-400"
      />
      <div
        ref={horizontalRef}
        hidden
        className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-blush-400"
      />
      {selected && (
        <SelectionBox
          key={selected.clipId}
          ref={boxRef}
          placement={selected.placement}
          place={selected.place}
          transform={selected.transform}
          format={format}
          handles={{
            scale: selected.fields.has("scale"),
            rotate: selected.fields.has("rotation"),
            stretchX: selected.fields.has("scaleX"),
            stretchY: selected.fields.has("scaleY"),
            pivot: selected.fields.has("pivotX") && selected.fields.has("pivotY"),
          }}
        />
      )}
    </div>
  );
}
