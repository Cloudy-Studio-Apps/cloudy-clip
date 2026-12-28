import { cn } from "@/ui";
import { keyframeConfig } from "../keyframe.config";
import type { KeyShapes } from "../keyframe.types";
import { DIAMOND_PATHS } from "../logic/diamond";

const { size, summarySize, summaryDrop, outline, miterLimit } = keyframeConfig.diamond;
const { rowHeight, groupHeight } = keyframeConfig.panel;
const VIEW_BOX = `${-size / 2} ${-size / 2} ${size} ${size}`;

/** The box of a key's diamond and of a summary one, centered on its time, in a band. */
const boxAt = (side: number, top: number) => ({
  width: side,
  height: side,
  marginLeft: -side / 2,
  top,
});
const KEY_BOX = boxAt(size, (rowHeight - size) / 2);
const SUMMARY_BOX = boxAt(summarySize, (groupHeight - summarySize) / 2 + summaryDrop);

interface KeyDiamondProps {
  /** Distance from time 0, in px. */
  x: number;
  /** The diamond's centre from the top, in px, for one that isn't in a band (a volume line's point). */
  y?: number;
  /** `ownerId|path|keyId`, for the pointer tools. */
  keyRef?: string;
  /** `ownerId|time` of a summary diamond, for the pointer tools. */
  summaryKey?: string;
  /** In an owner's summary row: smaller and grey, for every key at a time. */
  summary?: boolean;
  /** A key the selection holds: filled red. */
  selected?: boolean;
  /** How the value arrives and leaves (`keyShapes`). Without it, both halves are straight. */
  shapes?: KeyShapes;
  /** A key past its owner's ends. */
  outside?: boolean;
  title?: string;
}

/** One key in a band: a diamond at its time, each half shaped by how the value moves there. */
export function KeyDiamond({
  x,
  y,
  keyRef,
  summaryKey,
  summary,
  selected,
  shapes,
  outside,
  title,
}: KeyDiamondProps) {
  const arrives = shapes?.in ?? "straight";
  const leaves = shapes?.out ?? "straight";
  // The box is what takes the press: a diamond, or a square for a key that holds on both sides.
  const square = arrives === "hold" && leaves === "hold";
  return (
    <i
      data-key-ref={keyRef}
      data-key-summary={summaryKey}
      data-selected={selected ? "true" : undefined}
      title={title}
      className={cn(
        "absolute block cursor-pointer",
        !square && "rotate-45",
        outside && "opacity-40",
        selected
          ? "fill-mark stroke-mark"
          : summary
            ? "fill-muted-foreground stroke-muted-foreground hover:fill-foreground hover:stroke-foreground"
            : "fill-surface stroke-foreground hover:stroke-on",
      )}
      style={{
        ...(summary ? SUMMARY_BOX : KEY_BOX),
        left: x,
        ...(y !== undefined && { top: y - size / 2 }),
      }}
    >
      <svg
        viewBox={VIEW_BOX}
        className={cn("pointer-events-none size-full overflow-visible", !square && "-rotate-45")}
      >
        <path
          d={DIAMOND_PATHS[arrives][leaves]}
          strokeWidth={outline}
          strokeMiterlimit={miterLimit}
        />
      </svg>
    </i>
  );
}
