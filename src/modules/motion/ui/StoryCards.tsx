import { ArrowRight } from "lucide-react";
import { Fragment } from "react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import type { Clip, MotionPart } from "@/modules/project";
import { motionConfig } from "../motion.config";
import { motionRef } from "../motion.ref";
import { StoryCard } from "./StoryCard";

/** Enters, Stays, Leaves: what the clips do now, and which of the three the tab is about. */
export function StoryCards({
  clips,
  keyed,
}: {
  clips: readonly Clip[];
  keyed(part: MotionPart): boolean;
}) {
  const { find, view } = useModule(motionRef);
  const picked = useStore(view, (s) => s.part);

  const shownOf = (part: MotionPart) => {
    const ids = new Set(clips.map((clip) => clip.motion?.[part]?.preset));
    const block = clips.find((clip) => clip.motion?.[part])?.motion?.[part];
    if (!block) return { block, name: keyed(part) ? "Keyframes" : "None", keyed: keyed(part) };
    const preset = find(block.preset);
    return {
      block,
      still: preset?.still?.[part],
      name: ids.size > 1 ? "Mixed" : (preset?.name ?? block.preset),
      keyed: false,
    };
  };

  return (
    <div role="group" aria-label="What the clip does" className="flex items-start gap-1.5">
      {motionConfig.story.map((part, i) => {
        const { block, still, name, keyed: byKeys } = shownOf(part);
        return (
          <Fragment key={part}>
            {i > 0 && (
              <ArrowRight aria-hidden className="mt-5 size-3.5 shrink-0 text-muted-foreground" />
            )}
            <StoryCard
              part={part}
              block={block}
              still={still}
              name={name}
              keyed={byKeys}
              on={part === picked}
              onPick={() => view.setState({ part, choosing: false, category: null })}
            />
          </Fragment>
        );
      })}
    </div>
  );
}
