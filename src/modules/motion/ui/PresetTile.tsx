import type { MotionPart } from "@/modules/project";
import { cn } from "@/ui";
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
    <button
      type="button"
      aria-pressed={on}
      className="group/tile flex min-w-0 cursor-pointer flex-col gap-1 text-left"
      onClick={onPick}
      {...handlers}
    >
      <TilePicture canvasRef={canvasRef} on={on} />
      <span
        className={cn("truncate text-sm", on ? "font-bold text-mark" : "text-muted-foreground")}
      >
        {name}
      </span>
    </button>
  );
}
