import { motionConfig } from "@/modules/motion";
import type { Clip } from "@/modules/project";
import type { TextWhen } from "@/modules/text";
import { PreviewTile, TileButton } from "@/ui";
import type { TextAnimationPreset } from "../kinetic.types";
import { useAnimationTile } from "./tile.hook";

interface AnimationTileProps {
  preset: TextAnimationPreset;
  when: TextWhen;
  clip: Clip;
  onPick(): void;
}

/** One preset on a sample word in the clip's style, with its name under it. */
export function AnimationTile({ preset, when, clip, onPick }: AnimationTileProps) {
  const { canvasRef, handlers } = useAnimationTile(preset, when, clip);
  const { width, height } = motionConfig.tile;
  return (
    <TileButton
      name={preset.name}
      on={false}
      className="min-w-0 cursor-pointer"
      onClick={onPick}
      {...handlers}
    >
      <span className="block aspect-video w-full overflow-hidden rounded-xs">
        {/* A text's own colors are made to sit over a picture. */}
        <PreviewTile canvasRef={canvasRef} width={width} height={height} className="bg-stage!" />
      </span>
    </TileButton>
  );
}
