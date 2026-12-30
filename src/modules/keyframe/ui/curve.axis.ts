// What the graph paints behind its curves, a grid of times and values, and the labels of the values.
import { keyframeConfig } from "../keyframe.config";
import type { AxisMark } from "../keyframe.graph.types";
import type { GripScene } from "../keyframe.grips.types";

/** Paints a line down at round times and one across at each mark. */
export function drawGrid(
  ctx: CanvasRenderingContext2D,
  { width, height, scrollLeft, pxPerSecond }: GripScene,
  marks: readonly AxisMark[],
  color: string,
): void {
  const { gridSteps, gridMinPx, gridCoarsest, gridWidth } = keyframeConfig.graph;
  const step = gridSteps.find((s) => s * pxPerSecond >= gridMinPx) ?? gridCoarsest;
  ctx.lineWidth = gridWidth;
  ctx.strokeStyle = color;
  ctx.beginPath();
  const first = Math.ceil(scrollLeft / pxPerSecond / step) * step;
  for (let s = first; s * pxPerSecond - scrollLeft <= width; s += step) {
    const x = Math.round(s * pxPerSecond - scrollLeft) + 0.5;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (const mark of marks) {
    const y = Math.round(mark.y) + 0.5;
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();
}

/** Writes each mark's label at the left, over the curves on a background of its own; none that the graph's edge would cut. */
export function drawLabels(
  ctx: CanvasRenderingContext2D,
  height: number,
  marks: readonly AxisMark[],
  { font, fill, text }: { font: string; fill: string; text: string },
): void {
  const { left, pad, height: tall } = keyframeConfig.graph.tickLabel;
  ctx.font = font;
  ctx.textBaseline = "middle";
  for (const { y, label } of marks) {
    const top = y - tall / 2;
    if (top < 0 || top + tall > height) continue;
    ctx.fillStyle = fill;
    ctx.fillRect(left, top, ctx.measureText(label).width + 2 * pad, tall);
    ctx.fillStyle = text;
    ctx.fillText(label, left + pad, y);
  }
}
