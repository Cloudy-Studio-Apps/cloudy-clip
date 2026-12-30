import { useEffect, useRef } from "react";
import { useModule } from "@/core";
import type { DragEdge } from "@/modules/timeline";
import { tileScene } from "../logic/tile";
import { motionConfig } from "../motion.config";
import { motionRef } from "../motion.ref";
import type { Block, ClipPicture } from "../motion.types";

const { width, height } = motionConfig.tile;

interface MarkStillsProps {
  part: DragEdge;
  block: Block;
  picture: ClipPicture;
  /** How many there is room for. */
  count: number;
}

/** A part as a few still pictures of the clip on its way, side by side. */
export function MarkStills({ part, block, picture, count }: MarkStillsProps) {
  const row = useRef<HTMLDivElement>(null);
  const { find } = useModule(motionRef);
  useEffect(() => {
    const scene = tileScene(find, part, block);
    row.current?.querySelectorAll("canvas").forEach((canvas, i) => {
      const ctx = canvas.getContext("2d");
      if (ctx) scene.draw(ctx, picture, [scene.moment((i + 0.5) / count)]);
    });
  }, [block, count, find, part, picture]);
  return (
    <div ref={row} className="flex size-full divide-x divide-border-strong bg-surface-sunken">
      {Array.from({ length: count }, (_, i) => (
        <canvas
          key={i}
          width={width}
          height={height}
          className="h-full w-0 min-w-0 flex-1 object-cover"
        />
      ))}
    </div>
  );
}
