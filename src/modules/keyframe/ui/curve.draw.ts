import { MICROS_PER_SECOND } from "@/core";
import { trackValue } from "@/modules/project";
import { keyframeConfig } from "../keyframe.config";
import type { CurveScene, ShownCurve } from "../keyframe.graph.types";
import { keyPoint } from "../logic/graph";
import { handleSpots } from "../logic/handles";
import { refId } from "../logic/picking";
import { ownerEnd } from "../logic/range";

/** A number as the labels show it. */
function label(value: number): string {
  return String(Math.round(value * 100) / 100);
}

/** Traces one curve over the part of its owner's span that is in view, one sample per few pixels. */
function trace(ctx: CanvasRenderingContext2D, curve: ShownCurve, scene: CurveScene): void {
  const { pxPerSecond, scrollLeft, width } = scene;
  const { owner, track, scale } = curve;
  const pxOf = (time: number) => (time / MICROS_PER_SECOND) * pxPerSecond - scrollLeft;
  const from = Math.max(0, pxOf(owner.start));
  const to = Math.min(width, pxOf(ownerEnd(owner)));
  if (to <= from) return;
  ctx.beginPath();
  let started = false;
  for (let x = from; ; x = Math.min(to, x + keyframeConfig.graph.samplePx)) {
    const time = ((x + scrollLeft) / pxPerSecond) * MICROS_PER_SECOND;
    const value = trackValue(track, owner.toKeyTime(Math.round(time)));
    if (typeof value === "number" && Number.isFinite(value)) {
      const y = scale.toY(value);
      if (started) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
      started = true;
    }
    if (x >= to) break;
  }
  ctx.stroke();
}

/** Paints the handles of the primary curve's selected keys: a line from the key and a round knob. */
function drawHandles(
  ctx: CanvasRenderingContext2D,
  curves: readonly ShownCurve[],
  scene: CurveScene,
  colors: { line: string; knob: string; fill: string },
): void {
  for (const curve of curves) {
    for (const spot of handleSpots(curve, scene.selection, scene.pxPerSecond, scene.scrollLeft)) {
      ctx.strokeStyle = colors.line;
      ctx.lineWidth = keyframeConfig.graph.handleWidth;
      ctx.beginPath();
      ctx.moveTo(spot.anchor.x, spot.anchor.y);
      ctx.lineTo(spot.x, spot.y);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(spot.x, spot.y, keyframeConfig.graph.handleRadius, 0, Math.PI * 2);
      ctx.fillStyle = colors.fill;
      ctx.fill();
      ctx.strokeStyle = colors.knob;
      ctx.lineWidth = keyframeConfig.graph.knobWidth;
      ctx.stroke();
    }
  }
}

/**
 * Paints the graph: a grid at each second, the center line, every curve in its color (the primary
 * stronger, with its high and low at the left), then the keys as diamonds, red when selected, and
 * the handles of the primary's selected keys. Only the visible window is sampled.
 */
export function drawCurves(ctx: CanvasRenderingContext2D, scene: CurveScene): void {
  const { width, height, scrollLeft, pxPerSecond, curves, selection } = scene;
  const style = getComputedStyle(ctx.canvas);
  const token = (name: string) => style.getPropertyValue(name).trim();
  const colors = keyframeConfig.graph.colors.map(token);
  const grid = token("--border");
  const axis = token("--border-strong");
  const surface = token("--surface");
  const mark = token("--mark");
  const text = token("--muted-foreground");

  ctx.clearRect(0, 0, width, height);
  ctx.lineWidth = keyframeConfig.graph.gridWidth;
  const step =
    keyframeConfig.graph.gridSteps.find((s) => s * pxPerSecond >= keyframeConfig.graph.gridMinPx) ??
    keyframeConfig.graph.gridCoarsest;
  ctx.strokeStyle = grid;
  ctx.beginPath();
  const first = Math.ceil(scrollLeft / pxPerSecond / step) * step;
  for (let s = first; s * pxPerSecond - scrollLeft <= width; s += step) {
    const x = Math.round(s * pxPerSecond - scrollLeft) + 0.5;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  ctx.stroke();
  const middle = Math.round(height / 2) + 0.5;
  ctx.strokeStyle = axis;
  ctx.beginPath();
  ctx.moveTo(0, middle);
  ctx.lineTo(width, middle);
  ctx.stroke();

  // The primary goes last, so it lies on top.
  const ordered = [...curves].sort((a, b) => Number(a.primary) - Number(b.primary));
  for (const curve of ordered) {
    const color = colors[curve.slot % colors.length] ?? text;
    ctx.strokeStyle = color;
    const { primaryWidth, curveWidth, curveAlpha } = keyframeConfig.graph;
    ctx.lineWidth = curve.primary ? primaryWidth : curveWidth;
    ctx.globalAlpha = curve.primary ? 1 : curveAlpha;
    trace(ctx, curve, scene);
    ctx.globalAlpha = 1;
    if (curve.primary) {
      ctx.fillStyle = text;
      ctx.font = "10px monospace";
      ctx.textBaseline = "alphabetic";
      const { padding, labelLeft, labelAbove, labelBelow } = keyframeConfig.graph;
      ctx.fillText(label(curve.scale.high), labelLeft, padding - labelAbove);
      ctx.fillText(label(curve.scale.low), labelLeft, height - padding + labelBelow);
    }
  }

  const r = keyframeConfig.graph.keyRadius;
  for (const curve of ordered) {
    const color = colors[curve.slot % colors.length] ?? text;
    for (const key of curve.track.keys) {
      const p = keyPoint(curve, key, pxPerSecond, scrollLeft);
      if (!p || p.x < -r || p.x > width + r) continue;
      const picked = selection.has(
        refId({ ownerId: curve.owner.id, path: curve.path, keyId: key.id }),
      );
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - r - 1);
      ctx.lineTo(p.x + r + 1, p.y);
      ctx.lineTo(p.x, p.y + r + 1);
      ctx.lineTo(p.x - r - 1, p.y);
      ctx.closePath();
      ctx.fillStyle = picked ? mark : surface;
      ctx.fill();
      ctx.strokeStyle = picked ? mark : color;
      ctx.lineWidth = keyframeConfig.graph.keyWidth;
      ctx.stroke();
    }
  }
  drawHandles(ctx, ordered, scene, { line: text, knob: token("--foreground"), fill: surface });
}
