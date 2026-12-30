import { MICROS_PER_SECOND, type Micros } from "@/core";
import { keyMoments } from "@/modules/project";
import { keyframeConfig } from "../keyframe.config";
import type { ShownCurve } from "../keyframe.graph.types";
import type { GripScene } from "../keyframe.grips.types";
import { keySpots } from "../logic/graph";
import { handleSpots } from "../logic/handles";
import { refId } from "../logic/picking";
import { graphValue } from "../logic/progress";
import { ownerEnd } from "../logic/range";
import { sampled } from "../logic/sampling";

/** A number as the labels show it. */
function label(value: number): string {
  return String(Math.round(value * 100) / 100);
}

/** Traces one curve over the part of its owner's span that is in view, one sample per few pixels. */
function trace(ctx: CanvasRenderingContext2D, curve: ShownCurve, scene: GripScene): void {
  const { pxPerSecond, scrollLeft, width } = scene;
  const { owner, track, scale } = curve;
  const perPx = MICROS_PER_SECOND / pxPerSecond;
  const from = Math.round(Math.max(owner.start, scrollLeft * perPx));
  const to = Math.round(Math.min(ownerEnd(owner), (scrollLeft + width) * perPx));
  if (to <= from) return;
  // A jump is read at the keys' own times: there and back to the timeline can be off by a rounding.
  const exact = new Map<Micros, Micros>();
  const cuts = keyMoments(track, owner.toKeyTime(from), owner.toKeyTime(to)).map((key) => {
    const time = owner.toTimeline(key);
    exact.set(time - 1, key - 1).set(time, key);
    return time;
  });
  const runs = sampled(from, to, keyframeConfig.graph.samplePx * perPx, cuts, (time) =>
    graphValue(track, exact.get(time) ?? owner.toKeyTime(Math.round(time))),
  );
  ctx.beginPath();
  // A path's first `lineTo` only moves there.
  for (const { t, v } of runs.flat()) ctx.lineTo(t / perPx - scrollLeft, scale.toY(v));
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

/**
 * Paints the graph: a grid at each second, the center line, every curve in its color (the primary
 * stronger, with its high and low at the left), then the keys as diamonds, red when selected (a
 * color's are filled with it and outlined red), and
 * the handles of the selected keys. Only the visible window is sampled.
 */
export function drawCurves(ctx: CanvasRenderingContext2D, scene: GripScene): void {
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

  for (const curve of curves) {
    const color = colors[curve.slot % colors.length] ?? text;
    ctx.strokeStyle = color;
    const { primaryWidth, curveWidth, curveAlpha } = keyframeConfig.graph;
    ctx.lineWidth = curve.primary ? primaryWidth : curveWidth;
    ctx.globalAlpha = curve.primary ? 1 : curveAlpha;
    trace(ctx, curve, scene);
    ctx.globalAlpha = 1;
    if (curve.primary) {
      ctx.fillStyle = text;
      ctx.font = keyframeConfig.graph.font;
      ctx.textBaseline = "alphabetic";
      const { padding, labelLeft, labelAbove, labelBelow } = keyframeConfig.graph;
      ctx.fillText(label(curve.scale.high), labelLeft, padding - labelAbove);
      ctx.fillText(label(curve.scale.low), labelLeft, height - padding + labelBelow);
    }
  }

  const r = keyframeConfig.graph.keyRadius + keyframeConfig.graph.keyOutline;
  for (const { x, y, ref, curve, index } of keySpots(scene)) {
    const picked = selection.has(refId(ref));
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r, y);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x - r, y);
    ctx.closePath();
    const own = curve.track.blend === "color" ? String(curve.track.keys[index]!.value) : undefined;
    ctx.fillStyle = own ?? (picked ? mark : surface);
    ctx.fill();
    ctx.strokeStyle = picked ? mark : (colors[curve.slot % colors.length] ?? text);
    const { keyWidth, pickedColorWidth } = keyframeConfig.graph;
    ctx.lineWidth = picked && own ? pickedColorWidth : keyWidth;
    ctx.stroke();
  }
  drawHandles(ctx, scene, { line: text, knob: token("--foreground"), fill: surface, mark });
}
