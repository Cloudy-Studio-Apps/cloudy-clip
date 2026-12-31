/** The box around a picture as CSS, and written straight to the DOM. */
import type { CSSProperties } from "react";
import {
  clipPlacement,
  spacePlace,
  type ClipPlacement,
  type ClipTransform,
  type ProjectFormat,
  type SpacePlace,
} from "@/modules/project";
import { boxPoints, isLeaning, outwards, pointOnBox } from "../logic/box";
import { transformConfig } from "../transform.config";
import type { BoxLook, FramePoint, VisibleLayer } from "../transform.types";

/** Up, for a box whose own can't be told. */
const UP: FramePoint = { x: 0, y: -1 };

/**
 * CSS that puts the middle of an absolute element at a point of the frame (`boxPoints`), `gap` screen px
 * from it towards `out` (`outwards`) and turned to it: its top looks that way. Hidden without a point.
 */
export function handleStyle(
  point: FramePoint | null,
  out: FramePoint | null,
  gap = 0,
): CSSProperties {
  const { x, y } = out ?? UP;
  const angle = (Math.atan2(x, -y) * 180) / Math.PI;
  return {
    display: point ? "block" : "none",
    left: `${point?.x ?? 0}%`,
    top: `${point?.y ?? 0}%`,
    transformOrigin: "0 0",
    transform: `translate(${x * gap}px, ${y * gap}px) rotate(${angle}deg) translate(-50%, -50%)`,
  };
}

/** All that `SelectionBox` draws around a placed picture; `transform` is what places the pivot's cross. */
export function boxLook(
  placement: ClipPlacement,
  format: ProjectFormat,
  place?: SpacePlace,
  transform?: ClipTransform,
): BoxLook {
  const { center, ...points } = boxPoints(placement, format, place);
  const up = outwards({ center, ...points }, "t", format);
  const { lt, rt, rb, lb } = points;
  const corners = [lt, rt, rb, lb].filter((corner) => corner !== null);
  const isLevel = !place && placement.rotation % 90 === 0;
  // The box isn't mirrored, so a flipped axis puts the pivot on the other side. On a card that leans,
  // moving it wouldn't keep the picture in place: no cross.
  const pivot =
    transform && !isLeaning(place)
      ? pointOnBox(
          placement,
          format,
          place,
          transform.pivotX * (transform.scaleX < 0 ? -1 : 1),
          transform.pivotY * (transform.scaleY < 0 ? -1 : 1),
        )
      : null;
  return {
    outline: corners.map(({ x, y }) => `${x},${y}`).join(" "),
    // shortcut: with a corner behind the viewer there is no outline; cut it there if that is ever missed.
    outlineStyle: {
      display: corners.length === 4 ? "block" : "none",
      // A level line stays one sharp pixel wide, as a CSS outline is.
      shapeRendering: isLevel ? "crispEdges" : "auto",
    },
    parts: {
      ...Object.fromEntries(
        Object.entries(points).map(([side, point]) => [side, handleStyle(point, up)]),
      ),
      rotate: handleStyle(up && points.t, up, transformConfig.box.rotateGap),
      pivot: handleStyle(pivot, up),
    },
  };
}

/** Writes a look to the DOM of a `SelectionBox`. */
function writeBox(box: HTMLElement, { outline, outlineStyle, parts }: BoxLook): void {
  for (const part of box.querySelectorAll<HTMLElement | SVGElement>("[data-handle]")) {
    const { handle = "", side } = part.dataset;
    if (handle === "move") part.setAttribute("points", outline);
    Object.assign(part.style, handle === "move" ? outlineStyle : parts[side ?? handle]);
  }
}

/** Puts a `SelectionBox` around a placed picture straight on the DOM (gesture feedback without React renders). */
export function applyBox(
  box: HTMLElement,
  placement: ClipPlacement,
  format: ProjectFormat,
  place?: SpacePlace,
): void {
  writeBox(box, boxLook(placement, format, place));
}

/** The same for a clip's picture drawn with `transform`, which its place in space goes by, and its pivot's cross. */
export function boxPicture(
  box: HTMLElement,
  { source, transform, fit, space }: Pick<VisibleLayer, "source" | "transform" | "fit" | "space">,
  format: ProjectFormat,
): void {
  const place = space && spacePlace(format, space, transform);
  writeBox(box, boxLook(clipPlacement(format, source, transform, fit), format, place, transform));
}
