import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from "react";
import { Rotate3d } from "lucide-react";
import { useModule } from "@/core";
import { usePropsLive } from "@/modules/inspector";
import { previewRef } from "@/modules/preview";
import {
  clipPlacement,
  clipShownAt,
  clipSpace,
  projectRef,
  useOpenFormat,
  type Clip,
} from "@/modules/project";
import {
  boxPoints,
  handleStyle,
  outwards,
  transformConfig,
  transformRef,
  useLayerMoves,
  useLayerReader,
  type VisibleLayer,
} from "@/modules/transform";
import { turnBy } from "../logic/turn";
import { spaceConfig } from "../space.config";
import { commitTurn, startTurnGesture } from "./turn.gesture";

const { id, size, arrows } = spaceConfig.handle;
const gap = transformConfig.box.rotateGap;
const { key, degrees } = spaceConfig.drag;
const TITLE = `Turn and tilt (Shift snaps to ${transformConfig.rotation.shiftStep}°)`;

/**
 * The handle outside the bottom of the selected picture's box: drag it, or press the arrow keys, to
 * turn and tilt the card. Gone while its point is behind the viewer.
 */
export function TurnHandle({ clip, layer }: { clip: Clip; layer: VisibleLayer }) {
  const format = useOpenFormat();
  const project = useModule(projectRef).store;
  const { playback } = useModule(previewRef);
  const { takeCanvas } = useModule(transformRef);
  const live = usePropsLive(clip);
  const read = useLayerReader();
  const button = useRef<HTMLButtonElement>(null);
  const endDrag = useRef<() => void>(null);
  useEffect(() => () => endDrag.current?.(), []);

  const styleOf = ({ source, transform, fit, place }: VisibleLayer) => {
    const points = boxPoints(clipPlacement(format, source, transform, fit), format, place);
    return handleStyle(points.b, outwards(points, "b", format), gap);
  };
  const move = (layers: VisibleLayer[]) => {
    const now = layers.find(({ clipId }) => clipId === clip.id);
    if (now && button.current) Object.assign(button.current.style, styleOf(now));
  };
  useLayerMoves(move);

  /** The clip's own values at the playhead: its keys, without what its motion adds. */
  const startNow = () => {
    const now = project.getState().clips[clip.id] ?? clip;
    return clipSpace(clipShownAt(now, playback.getTime()));
  };

  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    endDrag.current = startTurnGesture({
      down: e.nativeEvent,
      start: startNow(),
      live,
      moved: () => move(read()),
      held: (taken) => takeCanvas(id, taken),
    });
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const way = arrows[e.key];
    if (!way || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
    // Not the playhead's step.
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat) return;
    const px = key / degrees;
    const start = startNow();
    commitTurn(live, start, turnBy(start, way[0] * px, way[1] * px, false));
  };

  return (
    <button
      ref={button}
      type="button"
      aria-label={TITLE}
      title={TITLE}
      className="pointer-events-auto absolute cursor-grab rounded-xs border border-primary bg-white p-px text-primary active:cursor-grabbing"
      style={{ ...styleOf(layer), width: size, height: size }}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
    >
      {/* Its top looks away from the box: down here, so the icon is turned back. */}
      <Rotate3d aria-hidden className="size-3 rotate-180" />
      {/* Its stem, towards the box: it stops short of the handle on that side. */}
      <span
        className="pointer-events-none absolute left-1/2 top-full w-px bg-primary"
        style={{ height: gap - size }}
      />
    </button>
  );
}
