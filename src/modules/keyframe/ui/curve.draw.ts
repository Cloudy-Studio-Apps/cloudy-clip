import type { KeyTrack, Vec2 } from "@/modules/project";
import { keyframeConfig } from "../keyframe.config";
import type { GripScene } from "../keyframe.grips.types";
import type { SideShape } from "../keyframe.types";
import { axisMarks } from "../logic/axis";
import { DIAMOND_PATHS } from "../logic/diamond";
import { curveColor, keySpots } from "../logic/graph";
import { handleSpots } from "../logic/handles";
import { curvePoints, pickedLines } from "../logic/lines";
import { keyShapes } from "../logic/sides";
import { drawGrid, drawLabels } from "./curve.axis";

function stroke(ctx: CanvasRenderingContext2D, points: readonly Vec2[]): void {
  ctx.beginPath();
  // A path's first `lineTo` only moves there.
  for (const { x, y } of points) ctx.lineTo(x, y);
  ctx.stroke();
}

/**
 * Paints the handles of the selected keys: a line from the key and a round knob, or only a dot for one
 * that is off. The picked one is red; the one under the pointer is larger, with a light outline.
 */
function drawHandles(
  ctx: CanvasRenderingContext2D,
  scene: GripScene,
  colors: { line: string; knob: string; fill: string; mark: string },
): void {
  const { handleWidth, handleRadius, offRadius, hoverGrow, knobWidth } = keyframeConfig.graph;
  for (const { id, x, y, anchor, off } of handleSpots(scene)) {
    const picked = id === scene.picked;
    const hovered = id === scene.hovered;
    if (!off) {
      ctx.strokeStyle = picked ? colors.mark : colors.line;
      ctx.lineWidth = handleWidth;
      ctx.beginPath();
      ctx.moveTo(anchor.x, anchor.y);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(x, y, (off ? offRadius : handleRadius) + (hovered ? hoverGrow : 0), 0, Math.PI * 2);
    ctx.fillStyle = picked ? colors.mark : off ? colors.knob : colors.fill;
    ctx.fill();
    ctx.strokeStyle = hovered
      ? colors.knob
      : picked
        ? colors.mark
        : off
          ? colors.fill
          : colors.knob;
    ctx.lineWidth = knobWidth;
    ctx.stroke();
  }
}

/** The outlines drawn so far, by their path: each is made once, when there is a canvas to draw on. */
const outlines = new Map<string, Path2D>();

/** A key's drawing around its point, square on a side whose value holds, as in Keyframes. */
function keyOutline(track: KeyTrack, i: number): Path2D {
  const { in: arrives, out: leaves } = keyShapes(track, i);
  const half = (shape: SideShape) => (shape === "hold" ? shape : "straight");
  const path = DIAMOND_PATHS[half(arrives)][half(leaves)];
  const outline = outlines.get(path) ?? new Path2D(path);
  outlines.set(path, outline);
  return outline;
}

/**
 * Paints the graph: a grid at round times and at the primary curve's values, every curve in its row's color
 * (the primary stronger), the parts the strip would change thicker, the values at the left, then the keys as
 * diamonds, square on a side that holds and red when selected (a color's are filled with it and outlined
 * red; a dashed line joins the two of one key), and the handles of the selected keys. Only the visible
 * window is sampled.
 */
export function drawCurves(ctx: CanvasRenderingContext2D, scene: GripScene): void {
  const { width, height, curves, selection } = scene;
  const style = getComputedStyle(ctx.canvas);
  const token = (name: string) => style.getPropertyValue(name).trim();
  const colors = new Map(curves.map(({ slot }) => [slot, token(curveColor(slot))]));
  const surface = token("--surface");
  const mark = token("--mark");
  const text = token("--muted-foreground");

  ctx.clearRect(0, 0, width, height);
  const primary = curves.find((curve) => curve.primary);
  const marks = primary ? axisMarks(primary, height) : [];
  drawGrid(ctx, scene, marks, { line: token("--border"), strong: token("--border-strong") });

  for (const curve of curves) {
    ctx.strokeStyle = colors.get(curve.slot)!;
    const { primaryWidth, curveWidth, curveAlpha, pickedWidth } = keyframeConfig.graph;
    ctx.lineWidth = curve.primary ? primaryWidth : curveWidth;
    ctx.globalAlpha = curve.primary ? 1 : curveAlpha;
    stroke(ctx, curvePoints(curve, scene));
    ctx.globalAlpha = 1;
    ctx.lineWidth = pickedWidth;
    for (const points of pickedLines(curve, scene)) stroke(ctx, points);
  }
  const { font, fontFamily } = keyframeConfig.graph;
  drawLabels(ctx, height, marks, {
    font: `${font} ${token(fontFamily)}`,
    fill: token("--surface-sunken"),
    text,
  });

  const { keyWidth, pickedColorWidth, handleWidth, pairDash } = keyframeConfig.graph;
  for (const { x, y, id, curve, index, other } of keySpots(scene)) {
    const picked = selection.has(id);
    ctx.strokeStyle = picked ? mark : colors.get(curve.slot)!;
    if (other !== undefined) {
      ctx.lineWidth = handleWidth;
      ctx.setLineDash([...pairDash]);
      stroke(ctx, [
        { x, y },
        { x, y: other },
      ]);
      ctx.setLineDash([]);
    }
    const outline = keyOutline(curve.track, index);
    const own = curve.track.blend === "color" ? String(curve.track.keys[index]!.value) : undefined;
    ctx.fillStyle = own ?? (picked ? mark : surface);
    ctx.lineWidth = picked && own ? pickedColorWidth : keyWidth;
    ctx.save();
    ctx.translate(x, y);
    ctx.miterLimit = keyframeConfig.diamond.miterLimit;
    ctx.fill(outline);
    ctx.stroke(outline);
    ctx.restore();
  }
  drawHandles(ctx, scene, { line: text, knob: token("--foreground"), fill: surface, mark });
}
