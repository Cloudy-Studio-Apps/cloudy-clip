import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import { previewRef } from "@/modules/preview";
import { projectRef, useOpenFormat, type Clip, type PlacedLive } from "@/modules/project";
import type { DragEdge } from "@/modules/timeline";
import { transformRef } from "@/modules/transform";
import { cn } from "@/ui";
import { drawPlaced } from "../logic/draw";
import { trailOf } from "../logic/trail";
import { motionConfig } from "../motion.config";
import { motionRef } from "../motion.ref";
import { DirectionDot } from "./DirectionDot";

const { least, size } = motionConfig.trail;

/**
 * An In or Out over the frame: faded steps of the clip toward its rest, a dotted line along its way and, when
 * the preset has a direction, the dot that turns it. It is painted by hand on an edit, also an unsaved one,
 * and hidden while the preview plays or something works on the canvas (`canvasTaken`): a tool, words being
 * typed, a drag of the clip.
 */
export function PartTrail({ clip, edge }: { clip: Clip; edge: DragEdge }) {
  const project = useModule(projectRef).store;
  const preview = useModule(previewRef);
  const format = useOpenFormat();
  const taken = useStore(useModule(motionRef).view, ({ picture }) =>
    picture?.look.id === clip.id ? picture : null,
  );
  const [playing, setPlaying] = useState(preview.playback.isPlaying);
  const taking = useStore(useModule(transformRef).canvasTaken, (s) => s.owners.length > 0);
  const off = playing || taking;
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const line = useRef<SVGLineElement>(null);
  const { width, height } = format;
  const scale = size / Math.max(width, height);

  const trailNow = useCallback(() => {
    const state = project.getState();
    const now = state.clips[clip.id];
    const live = preview.propsOverride(clip.id) as PlacedLive | undefined;
    return now && taken ? trailOf(state, now, edge, taken, live) : undefined;
  }, [clip.id, edge, preview, project, taken]);

  const paint = useCallback(() => {
    const ctx = canvas.current?.getContext("2d");
    const trail = trailNow();
    if (!ctx || !taken || !trail || !root.current || !line.current) return;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, width, height);
    for (const { place, opacity } of trail.steps) drawPlaced(ctx, taken.image, place, opacity);
    const { rest, far } = trail;
    const ends = { x1: far.x, y1: far.y, x2: rest.x, y2: rest.y };
    for (const [name, value] of Object.entries(ends)) {
      line.current.setAttribute(name, String(value));
    }
    const moves = Math.hypot(far.x - rest.x, far.y - rest.y) > least * Math.min(width, height);
    line.current.style.visibility = moves ? "" : "hidden";
    root.current.style.setProperty("--dot-x", `${(far.x / width) * 100}%`);
    root.current.style.setProperty("--dot-y", `${(far.y / height) * 100}%`);
  }, [height, scale, taken, trailNow, width]);

  useLayoutEffect(paint);
  useEffect(() => {
    const stops = [
      project.subscribe(paint),
      preview.onPropsOverride((id) => id === clip.id && paint()),
      preview.playback.onPlayingChange(() => setPlaying(preview.playback.isPlaying())),
    ];
    return () => stops.forEach((stop) => stop());
  }, [clip.id, paint, preview, project]);

  if (!taken) return null;
  return (
    // Faded out and not taken away, or the dot would lose the keyboard's focus.
    <div ref={root} data-motion-trail className={cn("absolute inset-0", off && "opacity-0")}>
      <canvas
        ref={canvas}
        width={Math.round(width * scale)}
        height={Math.round(height * scale)}
        className="absolute inset-0 size-full"
      />
      <svg
        className="absolute inset-0 size-full"
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
      >
        <line
          ref={line}
          className="stroke-white [stroke-dasharray:1_7] [stroke-linecap:round] [stroke-width:2.5px]"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <DirectionDot
        clip={clip}
        edge={edge}
        format={format}
        frame={root}
        off={off}
        restNow={() => trailNow()?.rest}
      />
    </div>
  );
}
