// WebKitGTK spike not run; uses red/blue lighter channel split and seeded slice offsets without ctx.filter (ruling R1).
import { prop } from "@/modules/element";
import { bump } from "../logic/easing";
import { seededRandom } from "../logic/noise";
import { transitionConfig } from "../transition.config";
import { defineTransitionPreset } from "../transition.points";
import { intensityProp } from "./presets.props";
import { ghostCanvas } from "./presets.cache";

/** A cut at the middle; around it, seeded horizontal slice offsets and a red/blue split. */
export const glitchPreset = defineTransitionPreset({
  id: "glitch",
  name: "Glitch",
  category: "glitch",
  alone: {
    cuts: true,
    reach: ({ box }) => ({ x: box.width * transitionConfig.reach.glitch, y: 0 }),
  },
  properties: {
    intensity: intensityProp(),
    slices: prop.number({ min: 0, max: 1, step: 0.01, control: "slider", label: "Slices" }),
  },
  defaults: () => ({ intensity: 0.6, slices: 1 }),
  mix(ctx, a, b, progress, props, env) {
    const { width, height } = ctx.canvas;
    // A clip alone has room around it: what is cut and how far it goes are the clip's.
    const area = env.clip?.box ?? { y: 0, width, height };
    const intensity = Math.min(1, Math.max(0, Number(props.intensity ?? 0.6)));
    const amount = intensity * bump(progress);
    const source = progress < 0.5 ? a : b;
    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    if (amount < 0.02) {
      ctx.drawImage(source, 0, 0, width, height);
      ctx.restore();
      return;
    }
    // The pattern changes ~12 times a second and is stable for a given junction and moment.
    const random = seededRandom(`glitch-${env.random()}-${Math.floor(env.elapsed * 12)}`);
    const sliceAmount = Math.min(1, Math.max(0, Number(props.slices ?? 1)));
    const slices = Math.ceil((4 + 12 * amount) * sliceAmount);
    ctx.drawImage(source, 0, 0, width, height);
    for (let i = 0; i < slices; i++) {
      const h = Math.max(2, Math.round(area.height * (0.01 + random() * 0.06)));
      const y = Math.floor(area.y + random() * (area.height - h));
      const dx = (random() * 2 - 1) * area.width * 0.12 * amount;
      ctx.drawImage(source, 0, y, width, h, dx, y, width, h);
    }
    // Red and blue ghosts: the picture, multiplied to one channel, added back with an offset.
    const ghost = ghostCanvas(ctx.canvas, width, height);
    if (ghost) {
      const t = ghost.ctx;
      const split = area.width * 0.02 * amount;
      const ghosts: [string, number][] = [
        ["#ff0000", -split],
        ["#0000ff", split],
      ];
      for (const [color, dx] of ghosts) {
        t.globalCompositeOperation = "copy";
        t.drawImage(source, 0, 0, width, height);
        // Over black, or the color would tint what is see-through.
        t.globalCompositeOperation = "destination-over";
        t.fillStyle = "#000000";
        t.fillRect(0, 0, width, height);
        t.globalCompositeOperation = "multiply";
        t.fillStyle = color;
        t.fillRect(0, 0, width, height);
        t.globalCompositeOperation = "destination-in";
        t.drawImage(source, 0, 0, width, height);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.6 * amount;
        ctx.drawImage(ghost.canvas, dx, 0);
      }
      t.globalCompositeOperation = "source-over";
    }
    ctx.restore();
  },
});
