import type { RefObject } from "react";
import { PreviewTile } from "@/ui";
import { motionConfig } from "../motion.config";
import { ClipStill } from "./ClipStill";
import { useMotionTab } from "./tab.context";

interface TilePictureProps {
  /** The canvas of `useMotionTile`. */
  canvasRef: RefObject<HTMLCanvasElement | null>;
}

/** The picture of a tile. */
export function TilePicture({ canvasRef }: TilePictureProps) {
  const tab = useMotionTab();
  const { width, height } = motionConfig.tile;
  return (
    <span className="block aspect-video w-full overflow-hidden rounded-xs bg-surface-sunken">
      {tab?.picture ? (
        <PreviewTile canvasRef={canvasRef} width={width} height={height} />
      ) : (
        tab && <ClipStill clip={tab.clip} />
      )}
    </span>
  );
}
