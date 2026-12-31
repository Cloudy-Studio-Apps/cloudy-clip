import { setProps } from "@/modules/element";
import { clipPlacement, flatPoint, spacePlace, type ClipTransform } from "@/modules/project";
import { startDrag } from "@/ui";
import { TRANSFORM_KEYS, transformPatch, unshift } from "../logic/commit";
import { toFramePoint } from "../logic/frame";
import {
  moveTransform,
  pivotTransform,
  rotateTransform,
  scaleTransform,
  stretchTransform,
} from "../logic/gestures";
import { rotateGrip } from "../logic/box";
import { flatPerPx, slideDelta } from "../logic/slide";
import type { TransformGestureOptions } from "../transform.types";
import { boxPicture } from "./box.style";
import { transformConfig } from "../transform.config";

const CURSORS: Record<TransformGestureOptions["mode"], string> = {
  move: "move",
  scale: "nwse-resize",
  rotate: "grabbing",
  stretchX: "ew-resize",
  stretchY: "ns-resize",
  pivot: "crosshair",
};

/**
 * Drags a clip's picture on the canvas. While dragging, the preview draws the live transform and
 * the box follows (no React renders, nothing in the project changes). Only the fields the element
 * supports change. Release commits one `element.setProps` with the changed fields (a `transform`
 * patch), so the gesture is a single undo step; Escape puts the picture back. On a card in space the pointer
 * is read where it falls on the card's own plane, as the card was at the press.
 */
export function startTransformGesture(options: TransformGestureOptions): void {
  const {
    mode,
    clipId,
    start,
    source,
    fit,
    fields,
    shift,
    still = start,
    space,
    format,
    frame,
    box,
    guides,
    down,
    preview,
    show,
    bus,
  } = options;
  // Fields the element doesn't support stay where they started.
  const supported = (next: ClipTransform): ClipTransform => ({
    ...next,
    ...Object.fromEntries(TRANSFORM_KEYS.filter((k) => !fields.has(k)).map((k) => [k, start[k]])),
  });
  const at = (e: PointerEvent) => toFramePoint(frame, format, e.clientX, e.clientY);
  const from = at(down);
  const stillPlacement = clipPlacement(format, source, still, fit);
  // Scale, stretch and rotation turn about the pivot, which sits at x/y.
  const pivot = { x: format.width / 2 + start.x, y: format.height / 2 + start.y };
  const place = space && spacePlace(format, space, start);
  const grip =
    mode === "rotate"
      ? rotateGrip(clipPlacement(format, source, start, fit), format, place, from)
      : from;
  const grabbed = flatPoint(place, grip);
  // What snaps is the pivot, also a card's.
  const snap =
    ((transformConfig.snap.screenPx * format.width) / frame.getBoundingClientRect().width) *
    flatPerPx(format, place, pivot);
  let current = start;

  const showGuides = (x: boolean, y: boolean) => {
    if (guides.vertical) guides.vertical.hidden = !x;
    if (guides.horizontal) guides.horizontal.hidden = !y;
  };

  const drawBox = (transform: ClipTransform) => {
    if (box) boxPicture(box, { source, transform, fit, space }, format);
  };

  const onMove = (e: PointerEvent) => {
    const pointer = at(e);
    const slide = slideDelta(format, place, from, pointer);
    const to = flatPoint(place, {
      x: pointer.x + (grip.x - from.x),
      y: pointer.y + (grip.y - from.y),
    });
    if (mode === "move") {
      const moved = moveTransform(start, slide, snap, still);
      current = moved.transform;
      showGuides(moved.snappedX, moved.snappedY);
    } else if (mode === "pivot") {
      current = pivotTransform(start, stillPlacement, slide);
    } else if (!grabbed || !to) {
      return; // Past the card's horizon: it stays as it was.
    } else if (mode === "scale") {
      current = scaleTransform(start, pivot, grabbed, to, shift?.scale);
    } else if (mode === "stretchX" || mode === "stretchY") {
      current = stretchTransform(start, pivot, mode === "stretchX" ? "x" : "y", grabbed, to);
    } else {
      current = rotateTransform(
        start,
        pivot,
        grabbed,
        to,
        e.shiftKey ? transformConfig.rotation.shiftStep : 0,
        still,
      );
    }
    current = supported(current);
    show(current);
    drawBox(current);
  };

  const letGo = () => {
    document.body.style.cursor = "";
    showGuides(false, false);
  };

  const commit = async () => {
    letGo();
    const patch = transformPatch(unshift(start, shift), unshift(current, shift), fields);
    const result = patch
      ? await bus.run(setProps, {
          clipIds: [clipId],
          patch: { transform: patch },
          at: preview.playback.getTime(),
        })
      : null;
    show(null);
    // On failure (or no change) React won't re-render the box: put it back where it was.
    if (!result?.ok) drawBox(start);
  };

  document.body.style.cursor = CURSORS[mode];
  startDrag({
    event: down,
    threshold: 0,
    onMove: (_dx, _dy, e) => onMove(e),
    onEnd: () => void commit(),
    onCancel() {
      letGo();
      show(null);
      drawBox(start);
    },
  });
}
