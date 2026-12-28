import { useLayoutEffect, useRef } from "react";
import { useStore } from "zustand";
import { notify, useKernel, useModule } from "@/core";
import { KeyDiamond, keyframeRef, setKey } from "@/modules/keyframe";
import { formatDb, type CompositionId, type KeyTrack } from "@/modules/project";
import { pxToTime, TIMELINE_CONTENT } from "@/modules/timeline";
import { cn } from "@/ui";
import { levelTop, movedLine, polylineOf } from "../../logic/clipline";
import { trackLineKeys, trackLinePoints } from "../../logic/trackline";
import { lineRef } from "../../sound.lines";
import type { LineKey, LinePoint, LineTarget } from "../../sound.line.types";
import { sendPoint, startLineGesture } from "./clipline.gesture";
import { TrackLineStroke } from "./TrackLineStroke";

interface TrackLineLaneProps {
  /** A track id, or "master" (of `compositionId`, in its `data-master-lane`). */
  target: LineTarget;
  /** The composition the lanes are of: the open one. */
  compositionId: CompositionId;
  /** The line being shown; none yet when it has no keys. */
  line: KeyTrack | undefined;
  /** The line is in front of the clips' lines: its points drag, a double-click adds one. */
  inFront: boolean;
  /** Draw volume is the tool: the lane takes strokes. */
  drawing: boolean;
  headerWidth: number;
  pxPerSecond: number;
  /** The stretch drawn, in px of the timeline. */
  from: number;
  to: number;
  /** Changes when the lanes may have moved: the lane measures again. */
  layout: number;
}

/**
 * One track's (or the master's) volume line over its lane, in the same box and taper as a clip's line: keyed points
 * as diamonds, flat at 0 dB with no keys (shown only in front). Its points are keys of the track or
 * the composition (`lineRef`), so everything goes through `keyframe`'s commands and selection, as a
 * clip's line does. In front, a diamond drags (one command on release, `sendPoint`; Escape puts it
 * back), a press selects it (Delete is `ClipLineKeys`'s) and a double-click on the line adds a
 * point at its level there. With Draw volume, `TrackLineStroke` takes strokes. The lane's place is
 * measured from the timeline's lane.
 */
export function TrackLineLane(props: TrackLineLaneProps) {
  const { target, compositionId, line, inFront, drawing, headerWidth, pxPerSecond, from, to } =
    props;
  const { bus } = useKernel();
  const wrapper = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const lines = useRef<(SVGPolylineElement | null)[]>([]);
  const diamonds = useRef(new Map<string, HTMLDivElement>());
  const { view } = useModule(keyframeRef);
  const { ownerId, path } = lineRef(target, compositionId);
  const picked = useStore(
    view,
    (s) => s.selection.find((ref) => ref.ownerId === ownerId && ref.path === path)?.keyId,
  );

  useLayoutEffect(() => {
    const element = wrapper.current;
    const content = element?.closest<HTMLElement>(TIMELINE_CONTENT);
    if (!element || !content) return;
    const lane = content.querySelector<HTMLElement>(
      target === "master" ? "[data-master-lane]" : `[data-track-id="${CSS.escape(target)}"]`,
    );
    if (!lane) {
      element.style.visibility = "hidden";
      return;
    }
    element.style.top = `${lane.getBoundingClientRect().top - content.getBoundingClientRect().top}px`;
    element.style.height = `${lane.offsetHeight}px`;
    element.style.visibility = "visible";
  });

  const points = trackLinePoints(line, from, to, pxPerSecond);
  const keys = trackLineKeys(line, pxPerSecond).filter((key) => key.x >= from && key.x <= to);
  const end = Math.max(to, ...keys.map((key) => key.x)) + 1;

  // A drag writes the line and the diamond with attributes and `style` only (rule 24).
  const show = (key: LineKey, at: LinePoint) => {
    const polyline = polylineOf(movedLine(points, key, at));
    for (const element of lines.current) element?.setAttribute("points", polyline);
    const diamond = diamonds.current.get(key.keyId);
    if (diamond) {
      diamond.style.left = `${at.x}px`;
      diamond.style.top = `${levelTop(at.db)}%`;
    }
  };
  const press = (key: LineKey, down: PointerEvent) => {
    const ref = { ownerId, path, keyId: key.keyId };
    view.setState({ selection: [ref], focused: true });
    if (!box.current) return;
    startLineGesture({
      down,
      area: box.current,
      from: key,
      width: end,
      onMove: (at) => show(key, at),
      onEnd(at) {
        if (!at || (at.x === key.x && at.db === key.db)) return show(key, key);
        const delta = pxToTime(at.x - key.x, pxPerSecond);
        void sendPoint(bus, ref, delta, at.db).then((sent) => {
          if (!sent) show(key, key);
        });
      },
    });
  };
  const add = (clientX: number) => {
    if (!box.current) return;
    const at = Math.max(
      0,
      pxToTime(clientX - box.current.getBoundingClientRect().left, pxPerSecond),
    );
    void bus.run(setKey, { ownerId, path, at }).then((result) => {
      if (!result.ok) notify("error", result.error.message);
    });
  };
  const shown = line !== undefined || inFront;
  const polyline = polylineOf(points);
  const editable = inFront && !drawing;
  const span = { left: from, width: Math.max(1, to - from) };
  return (
    <div ref={wrapper} className="invisible absolute right-0" style={{ left: headerWidth }}>
      <div ref={box} className="absolute inset-x-0 bottom-1 top-1">
        {shown && (
          <svg
            viewBox={`${from} 0 ${span.width} 100`}
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-y-0 h-full overflow-visible"
            style={span}
          >
            <polyline
              ref={(element) => void (lines.current[0] = element)}
              points={polyline}
              vectorEffect="non-scaling-stroke"
              className={cn("fill-none stroke-on", !inFront && "opacity-60")}
              strokeWidth={inFront ? 1.5 : 1}
              strokeDasharray={inFront ? undefined : "4 3"}
            />
            <polyline
              ref={(element) => void (lines.current[1] = element)}
              points={polyline}
              vectorEffect="non-scaling-stroke"
              className={cn(
                "fill-none stroke-transparent",
                editable ? "[pointer-events:stroke]" : "[pointer-events:none]",
              )}
              strokeWidth={9}
              onDoubleClick={(e) => {
                e.stopPropagation();
                add(e.clientX);
              }}
            />
          </svg>
        )}
        {drawing && (
          <TrackLineStroke
            line={{ ownerId, path }}
            inFront={inFront}
            pxPerSecond={pxPerSecond}
            from={from}
            to={to}
          />
        )}
        {shown &&
          keys.map((key) => (
            <div
              key={key.keyId}
              ref={(element) => {
                if (element) diamonds.current.set(key.keyId, element);
                else diamonds.current.delete(key.keyId);
              }}
              data-clipline-point
              className={cn("absolute size-0", editable && "pointer-events-auto")}
              style={{ left: key.x, top: `${levelTop(key.db)}%` }}
              onPointerDown={(e) => {
                if (!editable || e.button !== 0) return;
                e.stopPropagation();
                press(key, e.nativeEvent);
              }}
              onDoubleClick={(e) => e.stopPropagation()}
            >
              <KeyDiamond
                x={0}
                y={0}
                selected={picked === key.keyId}
                shapes={key.shapes}
                title={`${formatDb(key.db)} dB`}
              />
            </div>
          ))}
      </div>
    </div>
  );
}
