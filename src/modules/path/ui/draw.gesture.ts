import { pathData } from "@/modules/project";
import { startDrag } from "@/ui";
import type { FreehandOptions, PenOptions } from "../path.types";
import { framePoint } from "./path.paint";

/**
 * Draws one freehand stroke: the line follows the pointer in the DOM; release hands it over, and
 * Escape drops it.
 */
export function startFreehand({ event, frame, size, line, onDone }: FreehandOptions): void {
  const stroke = [framePoint(frame, size, event.clientX, event.clientY)];
  const show = () =>
    line.setAttribute("d", stroke.map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`).join(" "));
  show();
  startDrag({
    event,
    threshold: 0,
    onMove(_dx, _dy, e) {
      stroke.push(framePoint(frame, size, e.clientX, e.clientY));
      show();
    },
    onEnd() {
      line.setAttribute("d", "");
      onDone(stroke);
    },
    onCancel: () => line.setAttribute("d", ""),
  });
}

/**
 * One pen click: a corner where it lands; dragging before release pulls its out handle (the in
 * handle mirrored), redrawn in the DOM. `onChange` runs when the press ends.
 */
export function startPenPoint({ event, frame, size, points, line, onChange }: PenOptions): void {
  const at = framePoint(frame, size, event.clientX, event.clientY);
  const point = { x: at.x, y: at.y, inX: 0, inY: 0, outX: 0, outY: 0 };
  points.push(point);
  line.setAttribute("d", pathData(points, false));
  startDrag({
    event,
    onMove(_dx, _dy, e) {
      const to = framePoint(frame, size, e.clientX, e.clientY);
      point.outX = to.x - at.x;
      point.outY = to.y - at.y;
      point.inX = -point.outX;
      point.inY = -point.outY;
      line.setAttribute("d", pathData(points, false));
    },
    onEnd: onChange,
    onCancel: onChange,
  });
}
