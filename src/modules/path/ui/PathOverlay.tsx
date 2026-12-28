import { useEffect, useMemo, useRef } from "react";
import { useStore } from "zustand";
import { useKernel, useModule } from "@/core";
import { MovementLine } from "@/modules/keyframe";
import {
  insertPoint,
  nearestOnPath,
  pathData,
  useOpenFormat,
  type PathPoint,
  type PointPart,
} from "@/modules/project";
import { pressBox, transformRef } from "@/modules/transform";
import { tripPlaces } from "../logic/dots";
import { updatePath } from "../path.commands";
import { pathConfig } from "../path.config";
import { pathRef } from "../path.ref";
import type { BoxGrip } from "../path.types";
import { startBoxDrag } from "./box.gesture";
import { FrameSvg } from "./FrameSvg";
import { startPathEdit } from "./path.edit.gesture";
import { usePathKeys } from "./path.keys.hook";
import { framePoint, paintShown } from "./path.paint";
import { useShownPath } from "./path.shown.hook";
import { PathBox } from "./PathBox";
import { PathPoints } from "./PathPoints";
import { TripDots } from "./TripDots";

/**
 * The shown motion path over the frame (DOM only, never in a capture or export): its line, the dots of
 * the clip's trip, its points and the selected point's handles, and a box around it while the path is
 * selected. Drag a point or a handle (Alt breaks the pair; Ctrl on a point pulls out a handle it
 * doesn't have), press the line to select the path and drag it to move it all, double-click it to add a
 * point. Where the clip's own box covers the line it gets the press, unless the path is selected: then
 * that box hides. Delete is `usePathKeys`.
 */
export function PathOverlay() {
  const { bus } = useKernel();
  const { ui, selectBar } = useModule(pathRef);
  const { hideBox } = useModule(transformRef);
  const format = useOpenFormat();
  const root = useRef<HTMLDivElement>(null);
  const shown = useShownPath();
  const clip = shown?.clip;
  const path = shown?.path;
  const chosen = useStore(ui, (s) => s.selectedPoint);
  const point = path && chosen !== null && chosen < path.points.length ? chosen : null;
  const isPicked = useStore(ui, (s) => s.selected !== null);
  const isSelected = isPicked && path !== undefined;
  const places = useMemo(() => (clip ? tripPlaces(clip) : []), [clip]);

  const pathId = path?.id;
  // A point stays selected only while its path is shown and nothing else is pressed.
  useEffect(() => {
    ui.setState({ selectedPoint: null });
    if (!pathId) return;
    const onDown = (e: PointerEvent) => {
      // Its own points only: a mask's carry the same attributes.
      const part = e.target instanceof Element && e.target.closest("[data-point], [data-handle]");
      if (!part || !root.current?.contains(part)) ui.setState({ selectedPoint: null });
    };
    window.addEventListener("pointerdown", onDown, true);
    return () => window.removeEventListener("pointerdown", onDown, true);
  }, [pathId, ui]);

  // Also while a point is selected, so the box doesn't come and go under the pointer.
  useEffect(() => {
    if (!isSelected) return;
    hideBox("path", true);
    return () => hideBox("path", false);
  }, [isSelected, hideBox]);

  usePathKeys(path ?? null, point);

  if (!clip || !path || !format) return null;

  const paint = (points: PathPoint[]) => {
    if (root.current) paintShown(root.current, { ...path, points }, places, format);
  };
  const save = (points: PathPoint[]) => {
    void bus.run(updatePath, { pathId: path.id, points }).then((result) => {
      if (!result.ok) paint(path.points);
    });
  };
  /** What a drag on the overlay starts from; null when the press isn't one. */
  const press = (e: React.PointerEvent) => {
    if (e.button !== 0 || !root.current) return null;
    e.preventDefault();
    e.stopPropagation();
    const { points, closed } = path;
    const frame = root.current;
    return { event: e.nativeEvent, frame, size: format, points, closed, paint, onDrop: save };
  };

  const grabPoint = (e: React.PointerEvent, index: number, part: PointPart) => {
    const drag = press(e);
    if (!drag) return;
    if (part === "point") ui.setState({ selectedPoint: index });
    startPathEdit({ ...drag, index, part });
  };
  const grabBox = (e: React.PointerEvent, grip: BoxGrip) => {
    const drag = press(e);
    if (drag) startBoxDrag({ ...drag, grip });
  };
  const grabLine = (e: React.PointerEvent) => {
    const drag = press(e);
    if (!drag || pressBox(e.nativeEvent)) return;
    selectBar(clip.id);
    startBoxDrag({ ...drag, grip: "move" });
  };

  const addPoint = (e: React.MouseEvent) => {
    // Not selected by its first press: the clip's box took it.
    if (!isSelected || !root.current) return;
    e.stopPropagation();
    const at = framePoint(root.current, format, e.clientX, e.clientY);
    const near = nearestOnPath(path.points, path.closed, at);
    if (near.distance > pathConfig.line.addReach) return;
    ui.setState({ selectedPoint: near.segment + 1 });
    save(insertPoint(path.points, near.segment, near.t));
  };

  const d = pathData(path.points, path.closed);
  return (
    <div ref={root} className="pointer-events-none absolute inset-0">
      <FrameSvg format={format}>
        <path
          data-path-line
          d={d}
          fill="none"
          stroke="transparent"
          strokeWidth={pathConfig.line.hitWidth}
          vectorEffect="non-scaling-stroke"
          className="cursor-move"
          style={{ pointerEvents: "stroke" }}
          onPointerDown={grabLine}
          onDoubleClick={addPoint}
        >
          <title>Drag to move the path, double-click to add a point</title>
        </path>
      </FrameSvg>
      <div data-path-line className="contents">
        <MovementLine d={d} format={format} />
      </div>
      <TripDots path={path} places={places} format={format} />
      {isSelected && point === null && <PathBox path={path} format={format} onGrab={grabBox} />}
      <PathPoints path={path} selected={point} format={format} onGrab={grabPoint} />
    </div>
  );
}
