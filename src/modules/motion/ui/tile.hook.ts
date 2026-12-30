import { useMemo } from "react";
import { useModule } from "@/core";
import type { MotionPart } from "@/modules/project";
import { usePreviewTile, type PreviewDraw } from "@/ui";
import { tileScene } from "../logic/tile";
import { motionConfig } from "../motion.config";
import { motionRef } from "../motion.ref";
import type { Block } from "../motion.types";
import { useMotionTab } from "./tab.context";

/** A part on a preview tile, done by the tab's clip: still until it is hovered or focused. */
export function useMotionTile(part: MotionPart, block: Block | undefined, still?: number) {
  const picture = useMotionTab()?.picture;
  const { find } = useModule(motionRef);
  const draw = useMemo<PreviewDraw>(() => {
    const scene = tileScene(find, part, block, still);
    return (ctx, progress, elapsed) => {
      if (picture) scene.draw(ctx, picture, progress < 0 ? scene.still : scene.playing(elapsed));
    };
  }, [block, find, part, picture, still]);
  return usePreviewTile(draw, motionConfig.tile.times);
}
