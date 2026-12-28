import { useEffect, useMemo, useRef } from "react";
import { useStore } from "zustand";
import { deepEqual, useKernel, useModule } from "@/core";
import { MovementLine } from "@/modules/keyframe";
import { previewRef } from "@/modules/preview";
import {
  insertPoint,
  nearestOnPath,
  pathData,
  projectRef,
  useOpenFormat,
  type PathPoint,
  type PointPart,
} from "@/modules/project";
import { transformRef } from "@/modules/transform";
import { tripPlaces } from "../logic/dots";
import { updatePath } from "../path.commands";
import { pathConfig } from "../path.config";
import { pathRef } from "../path.ref";
import type { BoxGrip } from "../path.types";
import { startBoxDrag } from "./box.gesture";
import { previewFollowers } from "./followers.preview";
import { startPathEdit } from "./path.edit.gesture";
import { usePathKeys } from "./path.keys.hook";
import { framePoint, paintShown } from "./path.paint";
import { useShownPath } from "./path.shown.hook";
import { PathBox } from "./PathBox";
import { PathLine } from "./PathLine";
import { PathPoints } from "./PathPoints";
import { TripDots } from "./TripDots";

/**
 * The shown motion path over the frame (DOM only, never in a capture or export): its line, the dots of
 * the clip's trip, its points and the selected point's handles, and a box around it while the path is
 * selected. Drag a point or a handle (Alt breaks the pair; Ctrl on a point pulls out a handle it
 * doesn't have), press the line to select the path and drag it to move it all, double-click it to add a
 * point; the clips on it follow meanwhile. A clip on the line gets the press (`PathLine`), unless the
 * path is selected: then its box hides. Delete is `usePathKeys`.
 */
export function PathOverlay() {
  const { bus } = useKernel();
  const { ui, selectBar } = useModule(pathRef);
  const { hideBox } = useModule(transformRef);
  const preview = useModule(previewRef);
  const project = useModule(projectRef);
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

  const save = (points: PathPoint[]) => bus.run(updatePath, { pathId: path.id, points });
  /** What a drag on the overlay starts from; null when the press isn't one. */
  const press = (e: React.PointerEvent) => {
    const frame = root.current;
    if (e.button !== 0 || !frame) return null;
    e.preventDefault();
    e.stopPropagation();
    const { points: saved, closed } = path;
    const showClips = previewFollowers(path, preview, project);
    const paint = (points: PathPoint[]) => {
      paintShown(frame, { ...path, points }, places, format);
      showClips(points);
    };
    /** Draws all as it is saved now: an agent may have changed it since the press. */
    const putBack = () => {
      const { paths, clips } = project.store.getState();
      const now = paths?.[path.id];
      const rider = clips[clip.id];
      if (now && rider?.follow?.pathId === now.id) {
        paintShown(frame, now, tripPlaces(rider), format);
      }
      showClips(saved);
    };
    const onDrop = (points: PathPoint[]) => {
      if (deepEqual(points, saved)) return putBack();
      // The clips stay where they were dropped until the command has written it.
      void save(points).then(({ ok }) => (ok ? showClips(saved) : putBack()));
    };
    const drag = { event: e.nativeEvent, frame, size: format, points: saved, closed };
    return { ...drag, paint, onDrop, onCancel: putBack };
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
    if (!drag) return;
    selectBar(clip.id);
    startBoxDrag({ ...drag, grip: "move" });
  };

  const addPoint = (e: React.MouseEvent) => {
    // Not selected by its first press: a clip took it.
    if (!isSelected || !root.current) return;
    e.stopPropagation();
    const at = framePoint(root.current, format, e.clientX, e.clientY);
    const near = nearestOnPath(path.points, path.closed, at);
    if (near.distance > pathConfig.line.addReach) return;
    ui.setState({ selectedPoint: near.segment + 1 });
    void save(insertPoint(path.points, near.segment, near.t));
  };

  const d = pathData(path.points, path.closed);
  return (
    <div ref={root} className="pointer-events-none absolute inset-0">
      <PathLine
        path={path}
        d={d}
        isSelected={isSelected}
        format={format}
        onGrab={grabLine}
        onDoubleClick={addPoint}
      />
      <div data-path-line className="contents">
        <MovementLine d={d} format={format} />
      </div>
      <TripDots path={path} places={places} format={format} />
      {isSelected && point === null && <PathBox path={path} format={format} onGrab={grabBox} />}
      <PathPoints path={path} selected={point} format={format} onGrab={grabPoint} />
    </div>
  );
}
