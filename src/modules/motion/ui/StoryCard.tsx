import type { MotionPart } from "@/modules/project";
import { cn, tileRing } from "@/ui";
import { motionConfig } from "../motion.config";
import type { Block } from "../motion.types";
import { useMotionTile } from "./tile.hook";
import { TilePicture } from "./TilePicture";

interface StoryCardProps {
  part: MotionPart;
  block: Block | undefined;
  still: number | undefined;
  /** The preset's name, None, Mixed or Keyframes. */
  name: string;
  /** It is made of keyframes. */
  keyed: boolean;
  on: boolean;
  onPick(): void;
}

/** One part of the clip's story: its picture doing it, what the part is and the preset it has. */
export function StoryCard({ part, block, still, name, keyed, on, onPick }: StoryCardProps) {
  const { canvasRef, handlers } = useMotionTile(part, block, still);
  const { title } = motionConfig.parts[part];
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={`${title}: ${name}`}
      className={cn(
        "flex min-w-0 flex-1 basis-0 cursor-pointer flex-col items-center gap-1",
        tileRing(on),
      )}
      onClick={onPick}
      {...handlers}
    >
      <TilePicture canvasRef={canvasRef} />
      <span
        className={cn(
          "font-hand text-[13px] font-bold leading-none",
          !on && "text-muted-foreground",
        )}
      >
        {title}
      </span>
      <span className="flex max-w-full items-center gap-1 text-xs leading-none text-muted-foreground">
        {keyed && <i aria-hidden className="size-1.5 shrink-0 rotate-45 bg-mark" />}
        <span className="truncate">{name}</span>
      </span>
    </button>
  );
}
