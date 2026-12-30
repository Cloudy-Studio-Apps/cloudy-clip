import { useRef, type CSSProperties } from "react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import { isJoined, projectRef, type Clip } from "@/modules/project";
import { timelineRef, timeToPx } from "@/modules/timeline";
import { EDGE_NAMES, markVars, stillsRoom } from "../logic/marks";
import { motionConfig } from "../motion.config";
import { EdgeGrip } from "./EdgeGrip";
import { EdgeMark } from "./EdgeMark";
import { LoopMark } from "./LoopMark";

const { minWidth, top } = motionConfig.marks;

interface MotionMarksProps {
  clip: Clip;
  selected: boolean;
}

/** Over a clip on the timeline: how it enters, stays and leaves. Nothing on a clip that doesn't, a hold or a narrow one. */
export function MotionMarks({ clip, selected }: MotionMarksProps) {
  return clip.motion && !clip.motion.held ? <Marks clip={clip} selected={selected} /> : null;
}

function Marks({ clip, selected }: MotionMarksProps) {
  const root = useRef<HTMLDivElement>(null);
  const pxPerSecond = useStore(useModule(timelineRef).view, (s) => s.pxPerSecond);
  const joined = useStore(useModule(projectRef).store.api, (s) =>
    EDGE_NAMES.filter((edge) => clip.motion?.[edge] && isJoined(s, clip, edge)).join(),
  ).split(",");
  if (timeToPx(clip.duration, pxPerSecond) < minWidth) return null;
  const { loop } = clip.motion!;
  const edges = EDGE_NAMES.filter((edge) => clip.motion![edge]);
  return (
    // Under the other badges, which are there to be pressed.
    <div
      ref={root}
      data-motion-marks
      className="absolute inset-x-0 bottom-0 -z-10"
      style={{ ...markVars(clip, pxPerSecond), top } as CSSProperties}
    >
      {edges.map((edge) => (
        <EdgeMark
          key={edge}
          clip={clip}
          edge={edge}
          joined={joined.includes(edge)}
          selected={selected}
          room={selected ? stillsRoom(clip, edge, pxPerSecond) : 0}
        />
      ))}
      {loop && <LoopMark loop={loop} length={clip.duration} pxPerSecond={pxPerSecond} />}
      {edges
        .filter((edge) => !joined.includes(edge))
        .map((edge) => (
          <EdgeGrip key={edge} clip={clip} edge={edge} selected={selected} root={root} />
        ))}
    </div>
  );
}
