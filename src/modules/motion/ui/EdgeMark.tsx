import { memo } from "react";
import { useModule } from "@/core";
import type { Clip } from "@/modules/project";
import type { DragEdge } from "@/modules/timeline";
import { cn } from "@/ui";
import { curveLine, EDGES, markText } from "../logic/marks";
import { motionConfig } from "../motion.config";
import { motionRef } from "../motion.ref";
import { MarkStills } from "./MarkStills";
import { useTakenPicture } from "./taken.hook";

const { joined: replaced } = motionConfig.marks;

interface EdgeMarkProps {
  clip: Clip;
  edge: DragEdge;
  /** A transition plays instead. */
  joined: boolean;
  selected: boolean;
  /** How many still pictures there is room for. */
  room: number;
}

/**
 * How a clip enters or leaves, over it on the timeline: the wait hatched, and the part as still pictures of
 * the clip when it is selected and there is a picture and room, else as its curve. Its places are variables of the
 * marks' root, so a zoom doesn't render it.
 */
export const EdgeMark = memo(function EdgeMark({
  clip,
  edge,
  joined,
  selected,
  room,
}: EdgeMarkProps) {
  const presets = useModule(motionRef);
  const picture = useTakenPicture(clip, selected);
  const block = clip.motion![edge]!;
  const { side } = EDGES[edge];
  const text = joined ? replaced : markText(presets, edge, block);
  const curve = curveLine(edge, block.ease);
  return (
    <div className={cn("contents", joined && "[&>*]:opacity-35")}>
      {block.delay > 0 && (
        <div
          className="absolute inset-y-0 bg-[repeating-linear-gradient(135deg,var(--clip-foreground)_0_1px,var(--dim)_1px_6px)] opacity-50"
          style={{ [side]: 0, width: `max(0px, var(--${edge}-wait))` }}
        />
      )}
      <div
        role="img"
        aria-label={text}
        title={text}
        className="pointer-events-auto absolute inset-y-0 flex overflow-hidden bg-background/60"
        style={{ [side]: `var(--${edge}-wait)`, width: `var(--${edge}-length)` }}
      >
        {picture && room > 0 ? (
          <MarkStills part={edge} block={block} picture={picture} count={room} />
        ) : (
          <svg viewBox="0 0 1 1" preserveAspectRatio="none" className="size-full">
            <polygon points={`0,1 ${curve} 1,1`} className="fill-clip-foreground/20" />
            <polyline
              points={curve}
              vectorEffect="non-scaling-stroke"
              className="fill-none stroke-clip-foreground/70"
            />
          </svg>
        )}
      </div>
    </div>
  );
});
