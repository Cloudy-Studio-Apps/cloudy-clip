import type { RefObject } from "react";
import { cn, PreviewTile } from "@/ui";
import { motionConfig } from "../motion.config";
import { ClipStill } from "./ClipStill";
import { useMotionTab } from "./tab.context";

interface TilePictureProps {
  /** The canvas of `useMotionTile`. */
  canvasRef: RefObject<HTMLCanvasElement | null>;
  on: boolean;
}

/** The picture of a tile, ringed when it is the one that is on. */
export function TilePicture({ canvasRef, on }: TilePictureProps) {
  const tab = useMotionTab();
  const { width, height } = motionConfig.tile;
  return (
    <span
      className={cn(
        "block aspect-video w-full overflow-hidden rounded-xs bg-surface-sunken",
        on
          ? "shadow-[0_0_0_2px_var(--mark)]"
          : "shadow-[0_0_0_1px_var(--border-strong)] group-hover/tile:shadow-[0_0_0_1.5px_var(--primary)]",
      )}
    >
      {tab?.picture ? (
        <PreviewTile canvasRef={canvasRef} width={width} height={height} />
      ) : (
        tab && <ClipStill clip={tab.clip} />
      )}
    </span>
  );
}
