// WebKitGTK spike not run; b clipped to a pie path, a slice at half alpha beside it for the soft edge (ruling R1).
import { prop } from "@/modules/element";
import { defineTransitionPreset } from "../transition.points";
import { clamp01, eased } from "../logic/easing";
import { easeProp, softnessProp } from "./presets.props";
import { areaOf, drawOnly } from "./presets.mask";

/** b revealed by a pie sweeping from 12 o'clock by 2π·progress. */
export const clockPreset = defineTransitionPreset({
  id: "clock",
  name: "Clock wipe",
  category: "basic",
  alone: { name: "Clock" },
  properties: {
    direction: prop.enum(["cw", "ccw"]),
    softness: softnessProp(),
    ease: easeProp(),
  },
  defaults: () => ({ direction: "cw", softness: 0.05, ease: "linear" }),
  mix(ctx, a, b, progress, props, env) {
    const p = clamp01(eased(props, progress));
    if (p <= 0) return drawOnly(ctx, a);
    if (p >= 1) return drawOnly(ctx, b);
    const { width, height } = ctx.canvas;
    const area = areaOf(ctx, env);
    const [cx, cy] = [area.x + area.width / 2, area.y + area.height / 2];
    const s = clamp01(Number(props.softness ?? 0.05));
    const ccw = props.direction === "ccw";
    const radius = Math.hypot(width, height);
    drawOnly(ctx, a);
    // Side by side, never one over the other: what is see-through in `b` would show twice.
    const sector = (from: number, to: number, alpha: number) => {
      const angle = (sweep: number) => -Math.PI / 2 + (ccw ? -sweep : sweep);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, angle(from), angle(to), ccw);
      ctx.closePath();
      ctx.clip();
      ctx.globalAlpha = alpha;
      ctx.drawImage(b, 0, 0, width, height);
      ctx.restore();
    };
    // The soft edge grows from nothing and shrinks back, so it doesn't pop in at either end.
    const soft = s * Math.PI * Math.sin(Math.PI * p);
    const swept = 2 * Math.PI * p;
    if (soft > 0) sector(swept, Math.min(2 * Math.PI, swept + soft), 0.5);
    sector(0, swept, 1);
  },
});
