import { Fragment, useMemo } from "react";
import { deepEqual } from "@/core";
import { timeToPx } from "@/modules/timeline";
import type { KeyOwner } from "@/modules/animation";
import { bends, isStill, type KeyTrack } from "@/modules/project";
import { keyframeConfig } from "../keyframe.config";
import type { PanelWindow } from "../keyframe.types";
import { keysInWindow } from "../logic/range";
import { KeyDiamond } from "./KeyDiamond";
import { refId } from "../logic/picking";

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

/** The keys of one field along the timeline's scale: only the ones in the page window are drawn. */
export function KeyBand({ owner, path, track, scale, selectedIds }: KeyBandProps) {
  const { pxPerSecond, from, to } = scale;
  const keys = useMemo(() => keysInWindow(track, owner, from, to), [track, owner, from, to]);
  // Keys keep their order on the timeline, so the window is one run of the track.
  const first = keys[0] ? track.keys.indexOf(keys[0].key) : 0;
  const step = track.blend === "step";
  return (
    <div data-key-plane className="absolute inset-0 will-change-transform" style={SCROLLED}>
      {keys.map(({ key, time, inside }, i) => {
        const next = keys[i + 1];
        // Both: a `hold` is still yet its keys differ, and a spring between equal keys moves.
        const showsSpan =
          !step &&
          next !== undefined &&
          (!isStill(track, first + i) || !deepEqual(key.value, next.key.value));
        return (
          <Fragment key={key.id}>
            {showsSpan && (
              <i
                className="absolute top-[11px] h-0.5 bg-border-strong"
                style={{
                  left: timeToPx(time, pxPerSecond),
                  width: timeToPx(next.time - time, pxPerSecond),
                }}
              />
            )}
            <KeyDiamond
              x={timeToPx(time, pxPerSecond)}
              keyRef={refId({ ownerId: owner.id, path, keyId: key.id })}
              selected={selectedIds.has(refId({ ownerId: owner.id, path, keyId: key.id }))}
              step={step}
              eased={!step && bends(key)}
              outside={!inside}
            />
          </Fragment>
        );
      })}
    </div>
  );
}
