import { useRef } from "react";
import { useStore } from "zustand";
import { useModule, type Micros } from "@/core";
import { maskRef } from "@/modules/mask";
import { orderedMasks, projectRef } from "@/modules/project";
import { timeToPx, timelineRef, useHeaderWidth } from "@/modules/timeline";
import { automaskRef } from "../automask.ref";
import { changedSince } from "../logic/status";
import { timelineTime } from "../logic/time";
import { useLaneBox } from "./marks.lane.hook";

/**
 * The marks of the picked or selected clip's auto mask, over its lane: a diamond per clicked frame
 * (amber when it changed since the last tracking), red spans where the object was lost and amber
 * where the model is unsure, the tracked range as a stripe at the bottom, and while tracking a
 * stripe growing from the clicked frames. A mask has a handful of marks, so all are drawn.
 */
export function AutoMarks() {
  const root = useRef<HTMLDivElement>(null);
  const headerWidth = useHeaderWidth();
  const { ui, status } = useModule(automaskRef);
  const timeline = useModule(timelineRef);
  const project = useModule(projectRef).store.api;
  const selectedMask = useStore(useModule(maskRef).ui, (s) => s.selectedMaskId);
  const selection = useStore(timeline.view, (s) => s.selection);
  const pxPerSecond = useStore(timeline.view, (s) => s.pxPerSecond);
  const picking = useStore(ui, (s) => s.picking);
  const clips = useStore(project, (s) => s.clips);

  const clip = clips[picking?.clipId ?? (selection.length === 1 ? selection[0]! : "")];
  const masks = clip ? orderedMasks(clip) : [];
  const mask =
    masks.find((m) => m.id === (picking?.maskId ?? selectedMask)) ??
    (picking ? undefined : masks[0]);
  const shape = mask?.shape.kind === "auto" ? mask.shape : null;
  const key = clip && mask ? `${clip.id}/${mask.id}` : "";
  const job = useStore(status, (s) => s.masks[key]);
  const liveAt = useStore(ui, (s) => s.live[key]?.at);
  const box = useLaneBox(root, clip?.trackId);

  const x = (source: Micros) =>
    headerWidth + timeToPx(clip ? timelineTime(clip, source) : 0, pxPerSecond);
  const span = (from: Micros, to: Micros) => {
    const a = x(from);
    const b = x(to);
    return { left: Math.min(a, b), width: Math.max(3, Math.abs(b - a)) };
  };

  let marks = null;
  if (clip && shape && box) {
    const top = box.top + 3;
    const bottom = box.top + box.height - 3;
    const matte = job?.lastMatte;
    const first = shape.prompts[0]?.at;
    const front =
      job?.state === "tracking" && liveAt !== undefined && first !== undefined
        ? span(Math.min(first, liveAt), Math.max(first, liveAt))
        : null;
    marks = (
      <>
        {matte && !matte.still && (
          <div
            className="absolute h-1 bg-primary opacity-55"
            style={{ ...span(matte.from, matte.to), top: bottom - 4 }}
          />
        )}
        {front && <div className="absolute h-1 bg-primary" style={{ ...front, top: bottom - 4 }} />}
        {job?.problems.map((p) => (
          <div
            key={`${p.kind}${p.from}`}
            title={`${p.kind === "lost" ? "Lost" : "Unsure"}`}
            className={
              p.kind === "lost" ? "absolute h-[7px] bg-destructive" : "absolute h-[7px] bg-sand-300"
            }
            style={{ ...span(p.from, p.to), top }}
          />
        ))}
        {shape.prompts.map((p) => (
          <div
            key={p.at}
            className={`absolute size-2.5 -translate-x-1/2 rotate-45 shadow-[0_0_0_2px_var(--surface)] ${
              matte && changedSince(p, matte.prompts) ? "bg-sand-300" : "bg-primary"
            }`}
            style={{ left: x(p.at), top: (top + bottom) / 2 - 5 }}
          />
        ))}
      </>
    );
  }
  return (
    <div ref={root} className="pointer-events-none absolute inset-0 z-[12]">
      {marks}
    </div>
  );
}
