import { useEffect, useMemo, useRef } from "react";
import { useStore } from "zustand";
import { useKernel, useModule } from "@/core";
import { maskRef } from "@/modules/mask";
import { previewRef } from "@/modules/preview";
import { isInSpace, projectRef, useOpenFormat } from "@/modules/project";
import { transformRef, useTakeCanvas, useVisibleLayers } from "@/modules/transform";
import { cn } from "@/ui";
import { addAutoMask, setAutoPrompt } from "../automask.commands";
import { automaskRef } from "../automask.ref";
import { FollowChip } from "./FollowChip";
import { PickingBar } from "./PickingBar";
import { usePickingFollow } from "./picking.follow.hook";
import { usePickingFrame } from "./picking.frame.hook";
import { startPick } from "./picking.gesture";
import { usePickingKeys } from "./picking.keys.hook";
import type { PickingSubject } from "./picking.types";

/** The width the picking canvas is drawn at (its height follows the frame); CSS scales it. */
const CANVAS_WIDTH = 960;

/**
 * The picking layer over the preview, mounted only while picking (`ui.picking`) or while a mask
 * tracks. Picking: a click adds the thing under it, Alt+click (or Remove) takes it away, a drag a
 * box; the first click on a clip makes the mask (`automask.add`), later ones send the frame's whole
 * prompt (`automask.setPrompt`). Tracking shows the chip and each frame as it comes in; of a clip in space
 * only the chip.
 */
export function AutoPicking() {
  const { ui, status } = useModule(automaskRef);
  const picking = useStore(ui, (s) => s.picking);
  const tracking = useStore(status, (s) => {
    const key = Object.keys(s.masks).find((k) => s.masks[k]?.state === "tracking");
    return key ?? null;
  });
  const subject = useMemo<PickingSubject | null>(() => {
    if (picking) return picking;
    if (!tracking) return null;
    const cut = tracking.indexOf("/");
    return { clipId: tracking.slice(0, cut), maskId: tracking.slice(cut + 1) };
  }, [picking, tracking]);
  if (!subject) return null;
  return <PickingLayer key={subject.clipId} subject={subject} picking={picking !== null} />;
}

function PickingKeys() {
  usePickingKeys();
  return null;
}

function PickingLayer({ subject, picking }: { subject: PickingSubject; picking: boolean }) {
  const { bus } = useKernel();
  const { ui } = useModule(automaskRef);
  const maskUi = useModule(maskRef).ui;
  const transform = useModule(transformRef);
  const { playback } = useModule(previewRef);
  const project = useModule(projectRef).store;
  const format = useOpenFormat();
  const clip = useStore(project.api, (s) => s.clips[subject.clipId]);
  const mask = subject.maskId ? clip?.masks?.[subject.maskId] : undefined;
  const maskId = mask?.shape.kind === "auto" ? mask.id : null;
  const layer = useVisibleLayers().find((l) => l.clipId === subject.clipId);
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const rubber = useRef<HTMLDivElement>(null);
  usePickingFrame({ canvas, root, clip, mask, layer, format, picking });
  usePickingFollow(clip, maskId && `${subject.clipId}/${maskId}`);

  // The clicks and the mask drawn here are those of the clip's flat picture.
  useTakeCanvas("automask", picking, { flatFor: picking && layer ? subject.clipId : undefined });
  // While it only tracks the clip stays as it is, and in space the mask wouldn't sit on it.
  const isOffPicture = !picking && clip !== undefined && isInSpace(clip);
  useEffect(() => {
    if (!picking) return;
    transform.hideBox("automask", true);
    return () => transform.hideBox("automask", false);
  }, [picking, transform]);

  const press = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !layer || !rubber.current) return;
    event.preventDefault();
    event.stopPropagation();
    startPick({
      event: event.nativeEvent,
      frame: event.currentTarget,
      format,
      rubber: rubber.current,
      onDone(result) {
        const tool = ui.getState().tool;
        // With Box selected only a drag makes a box; a plain click does nothing.
        if (result.kind === "click" && tool === "box") return;
        const at = playback.getTime();
        const { clipId } = subject;
        const point =
          result.kind === "click"
            ? { x: result.x, y: result.y, include: !result.alt && tool !== "remove" }
            : undefined;
        const box =
          result.kind === "box"
            ? { x: result.x, y: result.y, width: result.width, height: result.height }
            : undefined;
        // The command adds the press to the frame's stored clicks: they are never re-sent.
        const done =
          maskId === null
            ? bus.run(addAutoMask, { clipId, at, points: point ? [point] : [], box })
            : bus.run(setAutoPrompt, { clipId, maskId, at, add: { point, box } });
        void done.then((outcome) => {
          if (!outcome.ok) return;
          if (maskId !== null) return;
          const created = (outcome.value as { maskId: string }).maskId;
          ui.setState({ picking: { clipId, maskId: created } });
          maskUi.setState({ selectedMaskId: created, selectedPointId: null });
        });
      },
    });
  };

  return (
    <div ref={root} className="absolute inset-0">
      {layer && (
        <canvas
          ref={canvas}
          width={CANVAS_WIDTH}
          height={Math.round((CANVAS_WIDTH * format.height) / format.width)}
          className={cn("pointer-events-none absolute inset-0 size-full", isOffPicture && "hidden")}
        />
      )}
      {picking && (
        <div
          className="pointer-events-auto absolute inset-0 cursor-crosshair"
          onPointerDown={press}
        >
          <div
            ref={rubber}
            className="pointer-events-none absolute hidden border-2 border-dashed border-foreground bg-foreground/10"
          />
        </div>
      )}
      {picking ? (
        <>
          <PickingKeys />
          <PickingBar clipId={subject.clipId} maskId={maskId} />
        </>
      ) : (
        maskId && <FollowChip clipId={subject.clipId} maskId={maskId} />
      )}
      <div
        data-hint
        className="pointer-events-none absolute inset-x-0 bottom-2 mx-auto w-fit max-w-[90%] rounded-sm bg-popover/85 px-2 py-0.5 text-center text-xs text-muted-foreground empty:hidden"
      >
        {layer ? null : picking ? "Put the playhead over the clip to pick on it." : null}
      </div>
    </div>
  );
}
