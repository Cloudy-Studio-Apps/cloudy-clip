import type { MotionPart } from "@/modules/project";
import { TileButton } from "@/ui";
import type { Block } from "../motion.types";
import { useMotionTile } from "./tile.hook";
import { TilePicture } from "./TilePicture";

interface PresetTileProps {
  part: MotionPart;
  /** Missing for None. */
  block?: Block;
  still?: number;
  name: string;
  on: boolean;
  onPick(): void;
}

/** One preset as the clip would do it, with its name under it. */
export function PresetTile({ part, block, still, name, on, onPick }: PresetTileProps) {
  const { canvasRef, handlers } = useMotionTile(part, block, still);
  return (
    <TileButton
      name={name}
      on={on}
      aria-pressed={on}
      className="min-w-0 cursor-pointer"
      onClick={onPick}
      {...handlers}
    >
      <TilePicture canvasRef={canvasRef} />
    </TileButton>
  );
}
