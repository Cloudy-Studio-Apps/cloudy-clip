import { paintStyle } from "@/modules/element";
import type { KeyTrack, Paint, Vec2 } from "@/modules/project";
import { keyframeConfig } from "../keyframe.config";
import type { GripScene } from "../keyframe.grips.types";
import type { SideShape } from "../keyframe.types";
import { axisMarks } from "../logic/axis";
import { DIAMOND_PATHS } from "../logic/diamond";
import { cornerSpots } from "../logic/corners";
import { curveColor, keySpots } from "../logic/graph";
import { handleSpots } from "../logic/handles";
import { knobSpots } from "../logic/knobs";
import { curvePoints, pickedLines } from "../logic/lines";
import { keyShapes } from "../logic/sides";
import { drawGrid, drawLabels } from "./curve.axis";

function stroke(ctx: CanvasRenderingContext2D, points: readonly Vec2[]): void {
  ctx.beginPath();
  // A path's first `lineTo` only moves there.
  for (const { x, y } of points) ctx.lineTo(x, y);
  ctx.stroke();
}

/** A round knob to drag. */
function drawKnob(
  ctx: CanvasRenderingContext2D,
  { x, y }: Vec2,
  radius: number,
  fill: string,
  line: string,
): void {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = line;
  ctx.lineWidth = keyframeConfig.graph.knobWidth;
  ctx.stroke();
}

/** Paints the corners and the knobs of the picked parts in their curve's color; the one under the pointer as a handle's. */
function drawKnobs(
  ctx: CanvasRenderingContext2D,
  scene: GripScene,
  curveColors: ReadonlyMap<number, string>,
  colors: { fill: string; knob: string },
): void {
  const { handleRadius, hoverGrow } = keyframeConfig.graph;
  for (const spot of [...cornerSpots(scene), ...knobSpots(scene)]) {
    const hovered = spot.id === scene.hovered;
    const line = hovered ? colors.knob : curveColors.get(spot.curve.slot)!;
    drawKnob(ctx, spot, handleRadius + (hovered ? hoverGrow : 0), colors.fill, line);
  }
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
  const { handleWidth, handleRadius, offRadius, hoverGrow } = keyframeConfig.graph;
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
    const radius = (off ? offRadius : handleRadius) + (hovered ? hoverGrow : 0);
    const fill = picked ? colors.mark : off ? colors.knob : colors.fill;
    const line = hovered ? colors.knob : picked ? colors.mark : off ? colors.fill : colors.knob;
    drawKnob(ctx, { x, y }, radius, fill, line);
  }
}

/** The blends whose diamonds are filled with the key's own color or gradient. */
const FILLED: ReadonlySet<KeyTrack["blend"]> = new Set(["color", "paint"]);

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
 * diamonds, square on a side that holds and red when selected (a color's or gradient's are filled with it and
 * outlined red; a dashed line joins the two of one key), the corners and knobs of the picked parts and the handles of
 * the selected keys. Only the visible window is sampled.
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
    const own = FILLED.has(curve.track.blend)
      ? (curve.track.keys[index]!.value as unknown as Paint)
      : undefined;
    ctx.lineWidth = picked && own ? pickedColorWidth : keyWidth;
    ctx.save();
    ctx.translate(x, y);
    ctx.miterLimit = keyframeConfig.diamond.miterLimit;
    // After the move: a gradient is drawn for a box centered on the origin.
    const { size } = keyframeConfig.diamond;
    ctx.fillStyle =
      own === undefined ? (picked ? mark : surface) : paintStyle(ctx, own, size, size);
    ctx.fill(outline);
    ctx.stroke(outline);
    ctx.restore();
  }
  const knob = token("--foreground");
  drawKnobs(ctx, scene, colors, { fill: surface, knob });
  drawHandles(ctx, scene, { line: text, knob, fill: surface, mark });
}
