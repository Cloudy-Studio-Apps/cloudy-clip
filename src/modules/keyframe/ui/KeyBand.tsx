import { useMemo } from "react";
import { deepEqual } from "@/core";
import { timeToPx } from "@/modules/timeline";
import { cn } from "@/ui";
import type { KeyOwner } from "@/modules/animation";
import { isStill, type KeyTrack } from "@/modules/project";
import { keyframeConfig } from "../keyframe.config";
import type { PanelWindow } from "../keyframe.types";
import { keysInWindow, spansInWindow } from "../logic/range";
import { KeyDiamond } from "./KeyDiamond";
import { RepeatKeys } from "./RepeatKeys";
import { refId } from "../logic/picking";
import { pickedSegments } from "../logic/segments";
import { keyShapes } from "../logic/sides";

/** What a band slides by: the timeline's scroll, kept on the panel as a CSS variable. */
export const SCROLLED = {
  transform: `translateX(calc(var(${keyframeConfig.panel.scrollVar}, 0px) * -1))`,
} as const;

interface KeyBandProps {
  owner: KeyOwner;
  path: string;
  track: KeyTrack;
  scale: PanelWindow;
  selectedIds: ReadonlySet<string>;
}

/** The keys of one field along the timeline's scale: the keys and segments of the page window are drawn. */
export function KeyBand({ owner, path, track, scale, selectedIds }: KeyBandProps) {
  const { pxPerSecond, from, to } = scale;
  const keys = useMemo(() => keysInWindow(track, owner, from, to), [track, owner, from, to]);
  const spans = useMemo(() => spansInWindow(track, owner, from, to), [track, owner, from, to]);
  const step = track.blend === "step";
  // The segments the strip would change, by their left key.
  const picked = useMemo(() => {
    const ids = track.keys.filter((k) =>
      selectedIds.has(refId({ ownerId: owner.id, path, keyId: k.id })),
    );
    return new Set(pickedSegments(track, new Set(ids.map((k) => k.id))));
  }, [track, owner.id, path, selectedIds]);
  return (
    <div data-key-plane className="absolute inset-0 will-change-transform" style={SCROLLED}>
      {!step &&
        spans.map(({ index, start, end }) => {
          const key = track.keys[index]!;
          const thick = picked.has(key.id);
          // Both: a `hold` is still yet its keys differ, and a spring between equal keys moves. A
          // picked segment shows even when it holds one value.
          const shows =
            thick || !isStill(track, index) || !deepEqual(key.value, track.keys[index + 1]!.value);
          if (!shows) return null;
          const line = thick
            ? keyframeConfig.panel.pickedSegmentHeight
            : keyframeConfig.panel.segmentHeight;
          return (
            <i
              key={key.id}
              className={cn("absolute", thick ? "bg-mark" : "bg-border-strong")}
              style={{
                top: (keyframeConfig.panel.rowHeight - line) / 2,
                height: line,
                left: timeToPx(start, pxPerSecond),
                width: timeToPx(end - start, pxPerSecond),
              }}
            />
          );
        })}
      <RepeatKeys owner={owner} track={track} scale={scale} />
      {keys.map(({ key, index, time, inside }) => (
        <KeyDiamond
          key={key.id}
          x={timeToPx(time, pxPerSecond)}
          keyRef={refId({ ownerId: owner.id, path, keyId: key.id })}
          selected={selectedIds.has(refId({ ownerId: owner.id, path, keyId: key.id }))}
          shapes={keyShapes(track, index)}
          outside={!inside}
        />
      ))}
    </div>
  );
}
