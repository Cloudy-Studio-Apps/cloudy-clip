import { useMemo } from "react";
import type { KeyOwner } from "@/modules/animation";
import type { KeyTrack } from "@/modules/project";
import { timeToPx } from "@/modules/timeline";
import { keyframeConfig } from "../keyframe.config";
import type { PanelWindow } from "../keyframe.types";
import { repeatsInWindow } from "../logic/repeats";

const { size } = keyframeConfig.repeats;
const { rowHeight, segmentHeight } = keyframeConfig.panel;

interface RepeatKeysProps {
  owner: KeyOwner;
  track: KeyTrack;
  scale: PanelWindow;
}

/** A loop's continued movement: a dashed line, with the keys it plays again dotted on it. Not to press. */
export function RepeatKeys({ owner, track, scale }: RepeatKeysProps) {
  const { pxPerSecond, from, to } = scale;
  const { times, lines } = useMemo(
    () => repeatsInWindow(track, owner, from, to, pxPerSecond),
    [track, owner, from, to, pxPerSecond],
  );
  return (
    <>
      {lines.map(({ start, end }) => (
        <i
          key={start}
          className="pointer-events-none absolute border-dashed border-border-strong"
          style={{
            top: (rowHeight - segmentHeight) / 2,
            borderTopWidth: segmentHeight,
            left: timeToPx(start, pxPerSecond),
            width: timeToPx(end - start, pxPerSecond),
          }}
        />
      ))}
      {times.map((time) => (
        <i
          key={time}
          className="pointer-events-none absolute rotate-45 border border-dotted border-muted-foreground"
          style={{
            width: size,
            height: size,
            top: (rowHeight - size) / 2,
            marginLeft: -size / 2,
            left: timeToPx(time, pxPerSecond),
          }}
        />
      ))}
    </>
  );
}
