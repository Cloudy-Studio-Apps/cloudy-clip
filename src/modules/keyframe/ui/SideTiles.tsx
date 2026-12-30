import { useMemo } from "react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import { CURVE_ACTIONS } from "../keyframe.actions.curves";
import type { KeyActionSpec } from "../keyframe.actions.types";
import { keyframeConfig } from "../keyframe.config";
import type { SidePicture, SideSwitchId } from "../keyframe.graph.types";
import { keyframeRef } from "../keyframe.ref";
import type { KeySide } from "../keyframe.types";
import { DIAMOND_PATHS } from "../logic/diamond";
import { actionShortcut } from "../logic/format";
import { findKeys } from "../logic/picking";
import { SIDES } from "../logic/slopes";
import { SIDE_SWITCHES, sideState } from "../logic/switches";
import { useKeyActions } from "./key.actions.hook";
import { useOwnerOf } from "./owner.hook";
import { PictureButton } from "./PictureButton";

const ACTIONS: readonly KeyActionSpec[] = Object.values(CURVE_ACTIONS);
const TILES = (Object.keys(SIDE_SWITCHES) as SideSwitchId[]).flatMap((id) =>
  SIDES.map((side) => {
    const action = ACTIONS.find(
      ({ switches: s }) => s?.what === id && s.sides.length === 1 && s.sides[0] === side,
    );
    return { id, side, shortcut: action && actionShortcut(action) };
  }),
);

/**
 * What each side of the selected keys can switch (`SIDE_SWITCHES`), as pictures, left and right side by
 * side: a press switches it. It follows the selection and the project while it is open.
 */
export function SideTiles() {
  const actions = useKeyActions();
  const ownerOf = useOwnerOf();
  const selection = useStore(useModule(keyframeRef).view, (s) => s.selection);
  const found = useMemo(() => findKeys(ownerOf, selection), [ownerOf, selection]);
  return (
    <div className="grid grid-cols-2 gap-1 p-1">
      {TILES.map(({ id, side, shortcut }) => {
        const what = SIDE_SWITCHES[id];
        const { on, why } = sideState(found, [side], what);
        const hint = what.hints[side];
        return (
          <PictureButton
            key={`${id}.${side}`}
            label={what.labels[side]}
            title={why ?? (shortcut ? `${hint} (${shortcut})` : hint)}
            on={on}
            disabled={why !== undefined}
            onPress={() => actions.switchSides(what, [side])}
          >
            <SideDrawing id={id} side={side} on={on} />
          </PictureButton>
        );
      })}
    </div>
  );
}

/** The picture of a side: the key, the curve there and its handle, or the dot of one that is off. */
function SideDrawing({ id, side, on }: { id: SideSwitchId; side: KeySide; on: boolean }) {
  const { sideWidth, sideHeight, drawings, ...sizes } = keyframeConfig.tiles;
  const { in: left, out: right } = drawings[id];
  const drawing = side === "out" && right ? right : left;
  const { curve, key, arm, knob, dot }: SidePicture = (!on && drawing.off) || drawing.on;
  return (
    <svg
      width={sideWidth}
      height={sideHeight}
      viewBox={`0 0 ${sideWidth} ${sideHeight}`}
      fill="none"
      aria-hidden
    >
      <g transform={side === "out" && !right ? `matrix(-1 0 0 1 ${sideWidth} 0)` : undefined}>
        <path d={curve} stroke="currentColor" strokeWidth={sizes.curveWidth} />
        {arm && <path d={arm} className="stroke-foreground" strokeWidth={sizes.armWidth} />}
        {knob && (
          <circle
            cx={knob.x}
            cy={knob.y}
            r={sizes.knobRadius}
            className="fill-background stroke-foreground"
            strokeWidth={sizes.knobWidth}
          />
        )}
        {dot && (
          <circle cx={dot.x} cy={dot.y} r={sizes.dotRadius} className="fill-subtle-foreground" />
        )}
        <path
          d={DIAMOND_PATHS.straight.straight}
          transform={`translate(${key.x} ${key.y}) scale(${sizes.keyScale})`}
          className="fill-mark [button:disabled_&]:fill-subtle-foreground"
        />
      </g>
    </svg>
  );
}
